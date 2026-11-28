import { describe, expect, it } from 'vitest';
import { AudioSongClock, heardTime, STALE_TIMESTAMP, type AudioTimeSource } from '../src/audio/songClock';
import { VirtualClock } from '../src/audio/clock';
import { CALIBRATION, offsetFromTaps, tapError } from '../src/audio/calibration';
import { onsetCorrection, detectOnset } from '../src/audio/onset';

/** Faux AudioContext piloté à la main. */
class FakeCtx implements AudioTimeSource {
  currentTime = 0;
  state: string = 'running';
  outputLatency = 0.02;
  baseLatency = 0.005;
  stamp: { contextTime: number; performanceTime: number } | null = null;
  suspends = 0;
  resumes = 0;
  getOutputTimestamp?: () => AudioTimestamp = () => (this.stamp ?? { contextTime: 0, performanceTime: 0 }) as AudioTimestamp;
  suspend(): Promise<void> { this.suspends++; this.state = 'suspended'; return Promise.resolve(); }
  resume(): Promise<void> { this.resumes++; return Promise.resolve(); }
}

describe('temps entendu (latence de sortie)', () => {
  it('extrapole un horodatage de sortie récent', () => {
    const ctx = new FakeCtx();
    ctx.stamp = { contextTime: 10, performanceTime: 5000 };
    expect(heardTime(ctx, 5050)).toBeCloseTo(10.05, 9);
  });
  it('se rabat sur currentTime − latence si l\'horodatage est périmé ou absent', () => {
    const ctx = new FakeCtx();
    ctx.currentTime = 12;
    ctx.stamp = { contextTime: 10, performanceTime: 5000 };
    expect(heardTime(ctx, 5000 + STALE_TIMESTAMP * 1000 + 50)).toBeCloseTo(12 - 0.02, 9);
    delete ctx.getOutputTimestamp;
    expect(heardTime(ctx, 0)).toBeCloseTo(11.98, 9);
    ctx.outputLatency = 0;
    expect(heardTime(ctx, 0)).toBeCloseTo(12 - 0.005, 9);
  });
});

describe('horloge de chanson audio', () => {
  const setup = (offsetMs = 0) => {
    const ctx = new FakeCtx();
    let perf = 1000;
    ctx.currentTime = 1;
    ctx.stamp = { contextTime: 1, performanceTime: perf };
    const clock = new AudioSongClock(ctx, 1.12, 0, offsetMs / 1000, () => perf);
    const advance = (s: number) => {
      perf += s * 1000;
      if (ctx.state === 'running') {
        ctx.currentTime += s;
        ctx.stamp = { contextTime: ctx.currentTime, performanceTime: perf };
      }
    };
    return { ctx, clock, advance, perf: () => perf };
  };

  it('le temps de chanson suit l\'horloge audio, démarrage planifié compris', () => {
    const { clock, advance } = setup();
    expect(clock.now()).toBeCloseTo(-0.12, 6);
    advance(0.12);
    expect(clock.now()).toBeCloseTo(0, 6);
    advance(2);
    expect(clock.now()).toBeCloseTo(2, 6);
  });
  it('la calibration décale le temps de jeu', () => {
    const late = setup(40);
    late.advance(3.12);
    expect(late.clock.now()).toBeCloseTo(3 - 0.04, 6);
    const early = setup(-25);
    early.advance(3.12);
    expect(early.clock.now()).toBeCloseTo(3 + 0.025, 6);
  });
  it('convertit l\'horodatage d\'une entrée passée', () => {
    const { clock, advance, perf } = setup();
    advance(5.12);
    expect(clock.fromPerf(perf() - 30)).toBeCloseTo(5 - 0.03, 6);
  });
  it('la pause fige le temps et suspend l\'audio', () => {
    const { ctx, clock, advance } = setup();
    advance(4.12);
    clock.pause();
    expect(clock.paused).toBe(true);
    expect(ctx.suspends).toBe(1);
    advance(10);
    expect(clock.now()).toBeCloseTo(4, 6);
    clock.pause();
    expect(ctx.suspends).toBe(1);
  });
  it('la reprise ne saute aucune note : figée tant que l\'audio n\'a pas réellement repris', () => {
    const { ctx, clock, advance } = setup();
    advance(4.12);
    clock.pause();
    advance(30); // onglet caché pendant 30 s : horodatage de sortie périmé
    clock.resume();
    expect(ctx.resumes).toBe(1);
    expect(clock.paused).toBe(false);
    // contexte encore « suspended » : l'horloge n'avance pas
    expect(clock.now()).toBeCloseTo(4, 6);
    advance(0.05);
    expect(clock.now()).toBeCloseTo(4, 6);
    ctx.state = 'running';
    advance(0.5);
    expect(clock.now()).toBeCloseTo(4.5, 6);
    clock.resume(); // sans effet hors pause
    expect(ctx.resumes).toBe(1);
  });
  it('reste monotone si l\'horodatage audio recule (gigue)', () => {
    const { ctx, clock, advance, perf } = setup();
    advance(3.12);
    const t = clock.now();
    ctx.stamp = { contextTime: ctx.currentTime - 0.01, performanceTime: perf() };
    expect(clock.now()).toBeGreaterThanOrEqual(t);
  });
  it('une interruption système (contexte interrompu) fige aussi le jeu', () => {
    const { ctx, clock, advance } = setup();
    advance(2.12);
    const t = clock.now();
    ctx.state = 'interrupted';
    advance(1);
    expect(clock.now()).toBe(t);
  });
});

describe('horloge virtuelle (bot, tests, mode muet)', () => {
  it('avance à la vitesse demandée, se met en pause et reprend', () => {
    let perf = 0;
    const c = new VirtualClock(1, 4, () => perf);
    perf = 500;
    expect(c.now()).toBeCloseTo(3, 9);
    expect(c.fromPerf(250)).toBeCloseTo(2, 9);
    c.pause();
    perf = 5000;
    expect(c.now()).toBeCloseTo(3, 9);
    c.resume();
    perf = 5250;
    expect(c.now()).toBeCloseTo(4, 9);
  });
});

describe('calibration', () => {
  const beat = 60 / CALIBRATION.bpm;
  it('mesure l\'écart au clic le plus proche, dans la série seulement', () => {
    expect(tapError(10 + 2 * beat + 0.03, 10, beat)).toBeCloseTo(0.03, 9);
    expect(tapError(10 + 5 * beat - 0.02, 10, beat)).toBeCloseTo(-0.02, 9);
    expect(tapError(10 - beat, 10, beat)).toBeNull();
    expect(tapError(10 + CALIBRATION.clicks * beat, 10, beat)).toBeNull();
  });
  it('fait la moyenne des frappes et l\'arrondit en ms', () => {
    expect(offsetFromTaps([0.04, 0.05, 0.06])).toBe(50);
    expect(offsetFromTaps([])).toBeNull();
    expect(offsetFromTaps([-0.0001])).toBe(0);
    expect(Object.is(offsetFromTaps([-0.0001]), -0)).toBe(false);
  });
  it('ignore une frappe parasite isolée', () => {
    expect(offsetFromTaps([0.04, 0.042, 0.038, 0.041, 0.039, 0.04, 0.04, -0.28])).toBe(40);
  });
  it('borne le réglage', () => {
    expect(offsetFromTaps([0.5, 0.5, 0.5])).toBe(CALIBRATION.maxMs);
    expect(offsetFromTaps([-0.5, -0.5])).toBe(CALIBRATION.minMs);
  });
});

describe('silence du décodeur MP3', () => {
  it('détecte le début du son et en déduit la correction', () => {
    const sr = 1000;
    const data = new Float32Array(2000);
    for (let i = 1100; i < 2000; i++) data[i] = Math.sin(i) * 0.8;
    const onset = detectOnset(data, sr);
    expect(onset).toBeGreaterThan(1.05);
    expect(onset).toBeLessThan(1.15);
    expect(onsetCorrection(onset, 1.05)).toBeGreaterThanOrEqual(0);
  });
});
