import { renderVoice } from '../synth/instruments';
import { Biquad } from '../synth/dsp';
import { Rng } from '../core/rng';

export type SfxId =
  | 'frappe' | 'frappeParfaite' | 'parade' | 'contre' | 'rate' | 'blessure'
  | 'fievre' | 'ko' | 'uiMove' | 'uiOk' | 'uiBack' | 'decompte' | 'go' | 'tenue';

const mix = (len: number, ...parts: Array<[Float32Array, number, number]>): Float32Array => {
  const out = new Float32Array(len);
  for (const [buf, gain, offset] of parts) for (let i = 0; i < buf.length && i + offset < len; i++) out[i + offset] = (out[i + offset] as number) + (buf[i] as number) * gain;
  return out;
};

function whoosh(sr: number, dur: number, from: number, to: number, seed: number): Float32Array {
  const n = Math.floor(dur * sr);
  const out = new Float32Array(n);
  const bp = new Biquad(sr, 'bp', from, 2);
  const r = new Rng(seed);
  for (let i = 0; i < n; i++) {
    const k = i / n;
    if (i % 32 === 0) bp.set(from + (to - from) * k, 2, 'bp');
    out[i] = bp.process(r.noise()) * Math.sin(Math.PI * k) * 1.4;
  }
  return out;
}

/** Fabrique tous les bruitages du jeu par synthèse (aucun fichier). */
export function buildSfx(sr: number): Record<SfxId, Float32Array> {
  const s = (inst: Parameters<typeof renderVoice>[0], p: number[], d: number, v: number, seed = 1) => renderVoice(inst, p, d, v, sr, seed);
  const kick = s('kick', [0], 0.2, 1);
  const snare = s('snare', [0], 0.2, 1, 2);
  const bell = s('bell', [88], 0.3, 0.8);
  const n = (sec: number) => Math.floor(sec * sr);
  return {
    frappe: mix(n(0.3), [kick, 0.7, 0], [snare, 0.5, 0]),
    frappeParfaite: mix(n(0.5), [kick, 0.8, 0], [snare, 0.5, 0], [s('bell', [96], 0.2, 0.6), 0.35, 0]),
    parade: mix(n(0.5), [s('tick', [0], 0.1, 1), 1, 0], [s('bell', [79], 0.2, 0.7), 0.6, 0]),
    contre: mix(n(0.6), [s('tick', [0], 0.1, 1), 1, 0], [s('bell', [86], 0.2, 0.8), 0.7, 0], [kick, 0.6, n(0.03)]),
    rate: mix(n(0.3), [s('bass', [36], 0.15, 0.8), 0.7, 0], [whoosh(sr, 0.2, 1200, 300, 4), 0.25, 0]),
    blessure: mix(n(0.5), [kick, 0.9, 0], [s('reese', [31], 0.25, 1), 0.7, 0], [s('clap', [0], 0.2, 1), 0.6, 0]),
    fievre: mix(n(1.4), [s('riser', [0], 0.6, 1), 0.8, 0], [s('crash', [0], 1, 1), 0.7, n(0.6)], [s('saw', [60, 64, 67, 72], 0.7, 0.8), 0.5, n(0.6)]),
    ko: mix(n(2.2), [kick, 1, 0], [s('crash', [0], 1, 1), 1, 0], [s('reese', [24], 1.2, 1), 0.8, 0], [s('bell', [72, 79, 84], 1, 0.7), 0.6, n(0.1)]),
    uiMove: s('tick', [0], 0.05, 0.4),
    uiOk: mix(n(0.4), [s('bell', [84], 0.15, 0.6), 0.6, 0], [s('bell', [91], 0.15, 0.6), 0.5, n(0.06)]),
    uiBack: mix(n(0.3), [s('bell', [79], 0.12, 0.5), 0.5, 0], [s('bell', [72], 0.12, 0.5), 0.5, n(0.06)]),
    decompte: mix(n(0.4), [s('rim', [0], 0.1, 1), 0.8, 0], [bell, 0.3, 0]),
    go: mix(n(1.2), [kick, 1, 0], [s('crash', [0], 1, 0.8), 0.8, 0], [s('brass', [60, 67, 72], 0.4, 0.9), 0.6, 0]),
    tenue: s('tick', [0], 0.05, 0.25),
  };
}
