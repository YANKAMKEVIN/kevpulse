import { adsr, Biquad, SawOsc, SquareOsc } from './dsp';
import { midiToFreq } from '../music/theory';
import { Rng } from '../core/rng';
import type { InstrumentId } from '../music/song';

export interface MixSettings {
  gain: number;
  pan: number;
  reverb: number;
  delay: number;
  /** Quantité d'atténuation par la grosse caisse (sidechain). */
  duck: number;
  /** Largeur stéréo (0 = mono) pour les voix polyphoniques. */
  width: number;
}

export const MIX: Record<InstrumentId, MixSettings> = {
  kick: { gain: 1.0, pan: 0, reverb: 0.02, delay: 0, duck: 0, width: 0 },
  snare: { gain: 0.55, pan: 0.02, reverb: 0.22, delay: 0, duck: 0, width: 0 },
  clap: { gain: 0.45, pan: -0.03, reverb: 0.3, delay: 0, duck: 0, width: 0.2 },
  hat: { gain: 0.2, pan: 0.25, reverb: 0.05, delay: 0, duck: 0.3, width: 0 },
  openhat: { gain: 0.18, pan: 0.3, reverb: 0.1, delay: 0, duck: 0.4, width: 0 },
  rim: { gain: 0.3, pan: -0.35, reverb: 0.15, delay: 0.15, duck: 0, width: 0 },
  crash: { gain: 0.22, pan: -0.15, reverb: 0.3, delay: 0, duck: 0.2, width: 0.4 },
  riser: { gain: 0.16, pan: 0, reverb: 0.4, delay: 0.2, duck: 0, width: 0.6 },
  bass: { gain: 0.5, pan: 0, reverb: 0, delay: 0, duck: 0.6, width: 0 },
  sub: { gain: 0.62, pan: 0, reverb: 0, delay: 0, duck: 0.65, width: 0 },
  reese: { gain: 0.38, pan: 0, reverb: 0.03, delay: 0, duck: 0.6, width: 0.3 },
  pad: { gain: 0.16, pan: 0, reverb: 0.45, delay: 0, duck: 0.65, width: 0.8 },
  epiano: { gain: 0.24, pan: -0.1, reverb: 0.3, delay: 0.1, duck: 0.4, width: 0.5 },
  stab: { gain: 0.22, pan: 0.05, reverb: 0.25, delay: 0.2, duck: 0.4, width: 0.6 },
  lead: { gain: 0.24, pan: 0.12, reverb: 0.25, delay: 0.28, duck: 0.15, width: 0.1 },
  pluck: { gain: 0.42, pan: 0.18, reverb: 0.3, delay: 0.2, duck: 0.1, width: 0.2 },
  violin: { gain: 0.26, pan: 0.2, reverb: 0.4, delay: 0.12, duck: 0.1, width: 0.2 },
  brass: { gain: 0.26, pan: -0.2, reverb: 0.25, delay: 0.05, duck: 0.15, width: 0.4 },
  bell: { gain: 0.24, pan: 0.25, reverb: 0.45, delay: 0.25, duck: 0, width: 0.3 },
  tick: { gain: 0.3, pan: -0.25, reverb: 0.25, delay: 0.2, duck: 0, width: 0 },
  scratch: { gain: 0.3, pan: 0.15, reverb: 0.12, delay: 0.12, duck: 0, width: 0 },
  saw: { gain: 0.2, pan: -0.1, reverb: 0.25, delay: 0.25, duck: 0.2, width: 0.5 },
};

const TAU = Math.PI * 2;

/** Durée de traîne ajoutée après la note (relâchement). */
const TAIL: Partial<Record<InstrumentId, number>> = {
  pad: 0.9, epiano: 0.6, violin: 0.35, brass: 0.2, bell: 1.4, lead: 0.15, saw: 0.25, crash: 1.6, pluck: 0.6, stab: 0.25, riser: 0.2,
};

export function voiceLength(inst: InstrumentId, dur: number): number {
  switch (inst) {
    case 'kick': return 0.45;
    case 'snare': case 'clap': return 0.3;
    case 'hat': return 0.07;
    case 'openhat': return 0.35;
    case 'rim': case 'tick': return 0.12;
    case 'crash': return 2.2;
    case 'scratch': return Math.min(dur, 0.35) + 0.05;
    default: return dur + (TAIL[inst] ?? 0.08);
  }
}

/** Rend une note en signal mono. `pitches` en MIDI (accords possibles). */
export function renderVoice(inst: InstrumentId, pitches: number[], dur: number, vel: number, sr: number, seed: number): Float32Array {
  const len = Math.ceil(voiceLength(inst, dur) * sr);
  const out = new Float32Array(len);
  const rng = new Rng(seed);
  const freqs = pitches.map(midiToFreq);
  const f0 = freqs[0] ?? 220;
  switch (inst) {
    case 'kick': {
      let ph = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const f = 44 + 120 * Math.exp(-t * 28);
        ph += f / sr;
        const body = Math.sin(TAU * ph) * Math.exp(-t * 7.5);
        const click = t < 0.004 ? rng.noise() * (1 - t / 0.004) * 0.5 : 0;
        out[i] = Math.tanh((body * 1.4 + click) * 1.3) * vel;
      }
      break;
    }
    case 'snare': case 'clap': {
      const bp = new Biquad(sr, 'bp', inst === 'snare' ? 2400 : 1400, inst === 'snare' ? 0.8 : 1.4);
      const hp = new Biquad(sr, 'hp', 600);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        let env: number;
        if (inst === 'clap') {
          const bursts = [0, 0.009, 0.018];
          env = 0;
          for (const b0 of bursts) if (t >= b0) env = Math.max(env, Math.exp(-(t - b0) * (b0 === 0.018 ? 16 : 130)));
        } else env = Math.exp(-t * 18);
        const n = hp.process(bp.process(rng.noise())) * env * 2.2;
        const tone = inst === 'snare' ? Math.sin(TAU * 185 * t) * Math.exp(-t * 30) * 0.6 : 0;
        out[i] = (n + tone) * vel;
      }
      break;
    }
    case 'hat': case 'openhat': case 'crash': {
      const hp = new Biquad(sr, 'hp', inst === 'crash' ? 4500 : 7000, 0.8);
      const decay = inst === 'hat' ? 55 : inst === 'openhat' ? 9 : 2.2;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const metal = Math.sign(Math.sin(TAU * 4200 * t) + Math.sin(TAU * 6150 * t) * 0.8) * 0.3;
        out[i] = hp.process(rng.noise() * 0.8 + metal * 0.4) * Math.exp(-t * decay) * vel;
      }
      break;
    }
    case 'rim': case 'tick': {
      const f = inst === 'rim' ? 1700 : 3100;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const s = Math.sin(TAU * f * t) + Math.sin(TAU * f * 1.47 * t) * 0.5 + (inst === 'tick' ? Math.sin(TAU * f * 2.76 * t) * 0.4 : 0);
        out[i] = s * Math.exp(-t * (inst === 'rim' ? 60 : 45)) * vel * 0.6;
      }
      break;
    }
    case 'riser': {
      const bp = new Biquad(sr, 'bp', 400, 3);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const k = Math.min(1, t / dur);
        if (i % 32 === 0) bp.set(300 + 7000 * k * k, 3, 'bp');
        out[i] = bp.process(rng.noise()) * k * k * vel * 1.5 * (t > dur ? Math.max(0, 1 - (t - dur) / 0.2) : 1);
      }
      break;
    }
    case 'scratch': {
      const bp = new Biquad(sr, 'bp', 1000, 4);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const wob = Math.sin(TAU * 7 * t + f0 * 0.01);
        if (i % 16 === 0) bp.set(f0 * 4 * (1.2 + wob), 5, 'bp');
        const saw = ((t * f0 * (1 + 0.6 * wob)) % 1) * 2 - 1;
        const env = adsr(t, Math.min(dur, 0.3), 0.005, 0.05, 0.7, 0.04);
        out[i] = (bp.process(rng.noise() * 0.7 + saw * 0.5) * 1.6) * env * vel;
      }
      break;
    }
    case 'bass': case 'sub': case 'reese': {
      const lp = new Biquad(sr, 'lp', 400, inst === 'bass' ? 3 : 1);
      const oscs = inst === 'reese' ? [new SawOsc(0), new SawOsc(0.33), new SawOsc(0.66)] : [new SawOsc(0)];
      const detune = inst === 'reese' ? [1, 1.007, 0.993] : [1];
      let subPh = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = adsr(t, dur, 0.004, 0.12, inst === 'sub' ? 0.9 : 0.65, 0.05);
        if (i % 16 === 0) lp.set(inst === 'reese' ? 300 + 900 * (0.5 + 0.5 * Math.sin(TAU * 0.6 * t)) : 140 + 1400 * Math.exp(-t * 12), inst === 'bass' ? 3 : 1);
        let s = 0;
        oscs.forEach((o, k) => { s += o.next(f0 * (detune[k] as number), sr); });
        subPh += f0 / sr;
        const sub = Math.sin(TAU * subPh);
        const tone = inst === 'sub' ? sub * 1.1 + lp.process(s) * 0.15 : lp.process(s / oscs.length) * 0.8 + sub * 0.6;
        out[i] = Math.tanh(tone * 1.2) * env * vel;
      }
      break;
    }
    case 'pad': case 'saw': case 'stab': case 'brass': {
      const lp = new Biquad(sr, 'lp', 1200, inst === 'stab' ? 2 : 0.9);
      const voices: Array<{ o: SawOsc; f: number }> = [];
      const spread = inst === 'pad' ? [-0.11, 0, 0.11] : inst === 'brass' ? [-0.04, 0.04] : [-0.07, 0.07];
      for (const f of freqs) for (const s of spread) voices.push({ o: new SawOsc(rng.next()), f: f * Math.pow(2, s / 12) });
      const [a, d, s, r] = inst === 'pad' ? [0.35, 0.5, 0.8, 0.9] : inst === 'stab' ? [0.003, 0.18, 0.15, 0.2] : inst === 'brass' ? [0.04, 0.15, 0.75, 0.18] : [0.01, 0.2, 0.6, 0.25];
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = adsr(t, dur, a, d, s, r);
        if (i % 16 === 0) {
          const cut = inst === 'pad' ? 900 + 500 * Math.sin(TAU * 0.15 * t) : inst === 'stab' ? 600 + 4500 * Math.exp(-t * 14) : inst === 'brass' ? 700 + 2600 * Math.min(1, t / 0.08) * (0.7 + 0.3 * env) : 1800;
          lp.set(cut, inst === 'stab' ? 2 : 0.9);
        }
        let v = 0;
        for (const vo of voices) v += vo.o.next(vo.f * (inst === 'brass' ? 1 + 0.003 * Math.sin(TAU * 5 * t) : 1), sr);
        out[i] = lp.process(v / Math.sqrt(voices.length)) * env * vel;
      }
      break;
    }
    case 'lead': {
      const osc = new SquareOsc(0, 0.35);
      const osc2 = new SawOsc(0.5);
      const lp = new Biquad(sr, 'lp', 3200, 1.2);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const vib = t > 0.15 ? 1 + 0.006 * Math.sin(TAU * 5.5 * t) : 1;
        const env = adsr(t, dur, 0.006, 0.1, 0.7, 0.12);
        out[i] = lp.process(osc.next(f0 * vib, sr) * 0.6 + osc2.next(f0 * 1.005 * vib, sr) * 0.4) * env * vel;
      }
      break;
    }
    case 'violin': {
      const osc = new SawOsc(0);
      const osc2 = new SawOsc(0.3);
      const f1 = new Biquad(sr, 'bp', 1100, 1.6);
      const f2 = new Biquad(sr, 'bp', 2700, 2);
      const lp = new Biquad(sr, 'lp', 5000);
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const vib = 1 + 0.008 * Math.sin(TAU * 6 * t) * Math.min(1, t / 0.25);
        const env = adsr(t, dur, 0.05, 0.1, 0.85, 0.3);
        const v = osc.next(f0 * vib, sr) + osc2.next(f0 * 1.003 * vib, sr) * 0.5;
        const bow = rng.noise() * 0.04;
        out[i] = lp.process(f1.process(v + bow) * 1.2 + f2.process(v) * 0.8 + v * 0.15) * env * vel * 0.9;
      }
      break;
    }
    case 'pluck': {
      // Karplus-Strong : corde pincée (pizzicato)
      for (const f of freqs) {
        const period = Math.max(2, Math.round(sr / f));
        const ring = new Float32Array(period);
        for (let i = 0; i < period; i++) ring[i] = rng.noise();
        let idx = 0;
        const decay = 0.996 - Math.min(0.01, f / 200000);
        for (let i = 0; i < len; i++) {
          const next = (idx + 1) % period;
          const v = ((ring[idx] as number) + (ring[next] as number)) * 0.5 * decay;
          ring[idx] = v;
          idx = next;
          const t = i / sr;
          const gate = t > dur ? Math.max(0, 1 - (t - dur) / 0.08) : 1;
          out[i] = (out[i] as number) + v * vel * gate * 0.8;
        }
      }
      break;
    }
    case 'epiano': case 'bell': {
      const ratio = inst === 'bell' ? 3.5 : 1;
      const index0 = inst === 'bell' ? 4 : 1.8;
      const decay = inst === 'bell' ? 1.6 : 3;
      for (const f of freqs) {
        for (let i = 0; i < len; i++) {
          const t = i / sr;
          const env = inst === 'bell' ? Math.exp(-t * decay) : adsr(t, dur, 0.003, 0.6, 0.35, 0.5) * Math.exp(-t * 0.8);
          const mod = Math.sin(TAU * f * ratio * t) * index0 * Math.exp(-t * (inst === 'bell' ? 2.5 : 6));
          out[i] = (out[i] as number) + Math.sin(TAU * f * t + mod) * env * vel * (0.7 / Math.sqrt(freqs.length));
        }
      }
      break;
    }
  }
  return out;
}
