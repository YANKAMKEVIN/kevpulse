/** Briques DSP pures (Float32Array), utilisables dans Node comme dans le navigateur. */

export type FilterType = 'lp' | 'hp' | 'bp';

/** Filtre biquad (RBJ), état interne par instance. */
export class Biquad {
  private b0 = 1; private b1 = 0; private b2 = 0; private a1 = 0; private a2 = 0;
  private x1 = 0; private x2 = 0; private y1 = 0; private y2 = 0;
  constructor(private readonly sr: number, private type: FilterType = 'lp', freq = 1000, q = 0.707) {
    this.set(freq, q);
  }
  set(freq: number, q = 0.707, type: FilterType = this.type): void {
    this.type = type;
    const f = Math.min(Math.max(freq, 10), this.sr * 0.45);
    const w = (2 * Math.PI * f) / this.sr;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    let b0: number, b1: number, b2: number;
    if (type === 'lp') { b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2; }
    else if (type === 'hp') { b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = (1 + cos) / 2; }
    else { b0 = alpha; b1 = 0; b2 = -alpha; }
    const a0 = 1 + alpha;
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0;
    this.a1 = (-2 * cos) / a0; this.a2 = (1 - alpha) / a0;
  }
  process(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1; this.x1 = x; this.y2 = this.y1; this.y1 = y;
    return y;
  }
}

/** Enveloppe ADSR évaluée à l'instant t (s) pour une note tenue `hold` secondes. */
export function adsr(t: number, hold: number, a: number, d: number, s: number, r: number): number {
  if (t < 0) return 0;
  let level: number;
  if (t < a) level = t / a;
  else if (t < a + d) level = 1 - (1 - s) * ((t - a) / d);
  else level = s;
  if (t > hold) {
    const atRelease = hold < a ? hold / a : hold < a + d ? 1 - (1 - s) * ((hold - a) / d) : s;
    const k = (t - hold) / r;
    return k >= 1 ? 0 : atRelease * (1 - k);
  }
  return level;
}

/** Oscillateur dent de scie à bande limitée (polyBLEP). */
export function polyBlep(t: number, dt: number): number {
  if (t < dt) { const x = t / dt; return x + x - x * x - 1; }
  if (t > 1 - dt) { const x = (t - 1) / dt; return x * x + x + x + 1; }
  return 0;
}

export class SawOsc {
  phase: number;
  constructor(phase = 0) { this.phase = phase; }
  next(freq: number, sr: number): number {
    const dt = freq / sr;
    const v = 2 * this.phase - 1 - polyBlep(this.phase, dt);
    this.phase += dt;
    if (this.phase >= 1) this.phase -= 1;
    return v;
  }
}

export class SquareOsc {
  phase: number;
  constructor(phase = 0, public width = 0.5) { this.phase = phase; }
  next(freq: number, sr: number): number {
    const dt = freq / sr;
    let v = this.phase < this.width ? 1 : -1;
    v += polyBlep(this.phase, dt);
    v -= polyBlep((this.phase + 1 - this.width) % 1, dt);
    this.phase += dt;
    if (this.phase >= 1) this.phase -= 1;
    return v;
  }
}

/** Ligne à retard circulaire. */
export class DelayLine {
  private readonly buf: Float32Array;
  private idx = 0;
  constructor(size: number) { this.buf = new Float32Array(Math.max(1, size)); }
  read(delay: number): number {
    const n = this.buf.length;
    let i = this.idx - Math.floor(delay);
    while (i < 0) i += n;
    return this.buf[i % n] as number;
  }
  write(x: number): void {
    this.buf[this.idx] = x;
    this.idx = (this.idx + 1) % this.buf.length;
  }
}

class Comb {
  private readonly buf: Float32Array;
  private idx = 0;
  private store = 0;
  constructor(size: number, private feedback: number, private damp: number) { this.buf = new Float32Array(size); }
  process(x: number): number {
    const y = this.buf[this.idx] as number;
    this.store = y * (1 - this.damp) + this.store * this.damp;
    this.buf[this.idx] = x + this.store * this.feedback;
    this.idx = (this.idx + 1) % this.buf.length;
    return y;
  }
}

class Allpass {
  private readonly buf: Float32Array;
  private idx = 0;
  constructor(size: number) { this.buf = new Float32Array(size); }
  process(x: number): number {
    const b = this.buf[this.idx] as number;
    this.buf[this.idx] = x + b * 0.5;
    this.idx = (this.idx + 1) % this.buf.length;
    return b - x;
  }
}

/** Réverbération de type Freeverb, stéréo. */
export class Reverb {
  private readonly combsL: Comb[];
  private readonly combsR: Comb[];
  private readonly apL: Allpass[];
  private readonly apR: Allpass[];
  constructor(sr: number, room = 0.84, damp = 0.25) {
    const k = sr / 44100;
    const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617];
    const aps = [556, 441, 341, 225];
    this.combsL = combs.map((c) => new Comb(Math.round(c * k), room, damp));
    this.combsR = combs.map((c) => new Comb(Math.round((c + 23) * k), room, damp));
    this.apL = aps.map((a) => new Allpass(Math.round(a * k)));
    this.apR = aps.map((a) => new Allpass(Math.round((a + 23) * k)));
  }
  process(inL: number, inR: number, out: [number, number]): void {
    const x = (inL + inR) * 0.015;
    let l = 0;
    let r = 0;
    for (const c of this.combsL) l += c.process(x);
    for (const c of this.combsR) r += c.process(x);
    for (const a of this.apL) l = a.process(l);
    for (const a of this.apR) r = a.process(r);
    out[0] = l;
    out[1] = r;
  }
}

/** Saturation douce. */
export const softClip = (x: number): number => Math.tanh(x);
