import { describe, expect, it } from 'vitest';
import { MIX, renderVoice, voiceLength } from '../src/synth/instruments';
import { adsr, Biquad, DelayLine, Reverb, SawOsc, SquareOsc } from '../src/synth/dsp';
import { encodeWav, renderSong } from '../src/synth/mixer';
import { arrange } from '../src/music/arrange';
import type { InstrumentId, SongDef } from '../src/music/song';
import { Rng, hashSeed } from '../src/core/rng';
import { clamp, damp, easeOutBack, easeOutCubic, lerp } from '../src/core/math';
import { Emitter } from '../src/core/emitter';

describe('instruments', () => {
  for (const inst of Object.keys(MIX) as InstrumentId[]) {
    it(`${inst} produit un signal fini et audible`, () => {
      const v = renderVoice(inst, [60, 64, 67], 0.4, 0.8, 22050, 3);
      expect(v.length).toBe(Math.ceil(voiceLength(inst, 0.4) * 22050));
      let peak = 0;
      for (const x of v) {
        expect(Number.isFinite(x)).toBe(true);
        peak = Math.max(peak, Math.abs(x));
      }
      expect(peak).toBeGreaterThan(0.005);
      expect(peak).toBeLessThan(4);
    });
  }
});

describe('DSP', () => {
  it('ADSR respecte ses phases', () => {
    expect(adsr(-1, 1, 0.1, 0.1, 0.5, 0.1)).toBe(0);
    expect(adsr(0.05, 1, 0.1, 0.1, 0.5, 0.1)).toBeCloseTo(0.5);
    expect(adsr(0.5, 1, 0.1, 0.1, 0.5, 0.1)).toBeCloseTo(0.5);
    expect(adsr(1.05, 1, 0.1, 0.1, 0.5, 0.1)).toBeCloseTo(0.25);
    expect(adsr(2, 1, 0.1, 0.1, 0.5, 0.1)).toBe(0);
    expect(adsr(0.06, 0.05, 0.1, 0.1, 0.5, 0.1)).toBeGreaterThan(0);
    expect(adsr(0.16, 0.15, 0.1, 0.1, 0.5, 0.1)).toBeGreaterThan(0);
  });
  it('le passe-bas atténue les aigus', () => {
    const lp = new Biquad(44100, 'lp', 200);
    const hp = new Biquad(44100, 'hp', 5000);
    let eLp = 0;
    let eHp = 0;
    for (let i = 0; i < 4410; i++) {
      const x = Math.sin((2 * Math.PI * 8000 * i) / 44100);
      eLp += lp.process(x) ** 2;
      eHp += hp.process(x) ** 2;
    }
    expect(eLp).toBeLessThan(eHp / 100);
  });
  it('oscillateurs, retard et réverbération restent bornés', () => {
    const saw = new SawOsc();
    const sq = new SquareOsc();
    const d = new DelayLine(10);
    const r = new Reverb(22050);
    const out: [number, number] = [0, 0];
    for (let i = 0; i < 2000; i++) {
      const a = saw.next(440, 22050);
      const b = sq.next(440, 22050);
      expect(Math.abs(a)).toBeLessThan(1.5);
      expect(Math.abs(b)).toBeLessThan(2.5);
      d.write(a);
      r.process(a, b, out);
      expect(Number.isFinite(out[0] + out[1])).toBe(true);
    }
    expect(Number.isFinite(d.read(5))).toBe(true);
  });
});

describe('mixage', () => {
  const tiny: SongDef = {
    id: 'mini', title: 'Mini', genre: 'test', tempo: [{ bar: 0, bpm: 140 }], leadInBeats: 1,
    sections: [{ name: 'A', bars: 2, role: 'duel', intensity: 3 }, { name: 'B', bars: 1, role: 'outro', intensity: 1 }],
    progression: ['Am@3'],
    drums: [{ kick: 'x...............' }, { kick: 'x...............' }, { kick: 'x...............' }, { kick: 'x...x...x...x...', snare: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx' }],
    bass: { inst: 'bass', pattern: 'x...o...5...3...', octave: 2 },
    pad: { inst: 'pad' },
    hero: { inst: 'lead', motifs: ['A4:4 C5:4 E5:8'] },
    boss: { inst: 'pluck', motifs: ['E4:4 _:4 E4:8'] },
  };
  it('rend une chanson normalisée sans NaN et l\'encode en WAV', () => {
    const buf = renderSong(arrange(tiny), 11025);
    let peak = 0;
    for (const x of buf.left) peak = Math.max(peak, Math.abs(x));
    expect(peak).toBeGreaterThan(0.8);
    expect(peak).toBeLessThanOrEqual(0.9);
    const wav = encodeWav(buf);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe('RIFF');
    expect(wav.length).toBe(44 + buf.left.length * 4);
  });
});

describe('utilitaires', () => {
  it('Rng est déterministe et borné', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 50; i++) expect(a.next()).toBe(b.next());
    const r = new Rng(0);
    for (let i = 0; i < 100; i++) {
      const n = r.int(2, 5);
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(5);
    }
    expect(['a', 'b']).toContain(r.pick(['a', 'b']));
    expect(() => r.pick([])).toThrow();
    expect(hashSeed('a')).not.toBe(hashSeed('b'));
  });
  it('fonctions mathématiques', () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
    expect(lerp(0, 10, 0.5)).toBe(5);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutBack(1)).toBeCloseTo(1);
    expect(damp(0, 10, 1000, 1)).toBeCloseTo(10);
  });
  it('émetteur : abonnement et désabonnement', () => {
    const e = new Emitter<{ ping: number }>();
    const got: number[] = [];
    const off = e.on('ping', (n) => got.push(n));
    e.emit('ping', 1);
    off();
    e.emit('ping', 2);
    off();
    e.on('ping', (n) => got.push(n * 10));
    e.clear();
    e.emit('ping', 3);
    expect(got).toEqual([1]);
  });
});
