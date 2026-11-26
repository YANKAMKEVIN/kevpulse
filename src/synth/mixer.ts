import { Biquad, DelayLine, Reverb, softClip } from './dsp';
import { MIX, renderVoice } from './instruments';
import type { ArrangedSong } from '../music/arrange';
import { hashSeed } from '../core/rng';

export interface StereoBuffer {
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
}

/** Enveloppe de sidechain : creux après chaque grosse caisse. */
function duckEnvelope(song: ArrangedSong, length: number, sr: number): Float32Array {
  const env = new Float32Array(length).fill(1);
  for (const ev of song.events) {
    if (ev.inst !== 'kick') continue;
    const start = Math.floor(ev.time * sr);
    const n = Math.floor(0.22 * sr);
    for (let i = 0; i < n && start + i < length; i++) {
      const k = i / n;
      const v = 1 - (1 - k * k) * 0.85 * ev.vel;
      if (v < (env[start + i] as number)) env[start + i] = v;
    }
  }
  return env;
}

/** Mixe une chanson arrangée en tampon stéréo (rendu hors ligne). */
export function renderSong(song: ArrangedSong, sr = 44100, onProgress?: (k: number) => void): StereoBuffer {
  const length = Math.ceil(song.duration * sr);
  const dryL = new Float32Array(length);
  const dryR = new Float32Array(length);
  const revIn = new Float32Array(length);
  const delIn = new Float32Array(length);
  const duck = duckEnvelope(song, length, sr);
  const seedBase = hashSeed(song.def.id);

  song.events.forEach((ev, n) => {
    const mix = MIX[ev.inst];
    const voice = renderVoice(ev.inst, ev.pitches, ev.dur, ev.vel, sr, seedBase + n * 7919);
    const start = Math.floor(ev.time * sr);
    // panoramique à puissance constante, légère variation pour les voix larges
    const pan = Math.max(-1, Math.min(1, mix.pan + (mix.width ? ((n % 5) - 2) * 0.12 * mix.width : 0)));
    const gl = Math.cos(((pan + 1) * Math.PI) / 4) * mix.gain;
    const gr = Math.sin(((pan + 1) * Math.PI) / 4) * mix.gain;
    for (let i = 0; i < voice.length; i++) {
      const j = start + i;
      if (j >= length) break;
      const d = 1 - mix.duck * (1 - (duck[j] as number));
      const v = (voice[i] as number) * d;
      dryL[j] = (dryL[j] as number) + v * gl;
      dryR[j] = (dryR[j] as number) + v * gr;
      if (mix.reverb) revIn[j] = (revIn[j] as number) + v * mix.reverb * mix.gain;
      if (mix.delay) delIn[j] = (delIn[j] as number) + v * mix.delay * mix.gain;
    }
    if (onProgress && n % 200 === 0) onProgress(n / song.events.length);
  });

  // retour d'effets
  const reverb = new Reverb(sr, 0.86, 0.3);
  const bpm = song.tempo.bpmAt(0);
  const delaySamples = Math.round((60 / bpm) * 0.75 * sr);
  const dl = new DelayLine(delaySamples + 1);
  const dr = new DelayLine(delaySamples + 1);
  const delayLp = new Biquad(sr, 'lp', 3000);
  const hpL = new Biquad(sr, 'hp', 28);
  const hpR = new Biquad(sr, 'hp', 28);
  const rv: [number, number] = [0, 0];
  let envF = 0;
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  let peak = 0;
  for (let i = 0; i < length; i++) {
    reverb.process(revIn[i] as number, revIn[i] as number, rv);
    const echoL = dl.read(delaySamples);
    const echoR = dr.read(delaySamples);
    const din = delayLp.process(delIn[i] as number);
    dl.write(din + echoR * 0.42);
    dr.write(echoL * 0.42);
    let l = (dryL[i] as number) + rv[0] * 0.9 + echoL * 0.55;
    let r = (dryR[i] as number) + rv[1] * 0.9 + echoR * 0.55;
    l = hpL.process(l);
    r = hpR.process(r);
    // compresseur de bus doux
    const lvl = Math.max(Math.abs(l), Math.abs(r));
    envF = lvl > envF ? envF + (lvl - envF) * 0.01 : envF + (lvl - envF) * 0.0002;
    const gain = envF > 0.6 ? 0.6 / envF + (1 - 0.6 / envF) * 0.35 : 1;
    l = softClip(l * gain * 1.15);
    r = softClip(r * gain * 1.15);
    left[i] = l;
    right[i] = r;
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
  }
  const norm = peak > 0 ? 0.89 / peak : 1;
  for (let i = 0; i < length; i++) {
    left[i] = (left[i] as number) * norm;
    right[i] = (right[i] as number) * norm;
  }
  return { left, right, sampleRate: sr };
}

/** Encode un tampon stéréo en WAV PCM 16 bits. */
export function encodeWav(buf: StereoBuffer): Uint8Array {
  const n = buf.left.length;
  const data = new DataView(new ArrayBuffer(44 + n * 4));
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); data.setUint32(4, 36 + n * 4, true); str(8, 'WAVE'); str(12, 'fmt ');
  data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 2, true);
  data.setUint32(24, buf.sampleRate, true); data.setUint32(28, buf.sampleRate * 4, true);
  data.setUint16(32, 4, true); data.setUint16(34, 16, true); str(36, 'data'); data.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) {
    data.setInt16(44 + i * 4, Math.max(-1, Math.min(1, buf.left[i] as number)) * 32767, true);
    data.setInt16(46 + i * 4, Math.max(-1, Math.min(1, buf.right[i] as number)) * 32767, true);
  }
  return new Uint8Array(data.buffer);
}
