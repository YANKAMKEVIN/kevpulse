import type { SongClock } from './clock';
import { buildSfx, type SfxId } from './sfx';
import { detectOnset, onsetCorrection } from './onset';

/**
 * Moteur audio Web Audio : musique décodée, bruitages synthétisés, horloge précise.
 * Tout est muet et sans erreur quand l'audio est indisponible (tests, navigateurs restrictifs).
 */
export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicGain!: GainNode;
  private sfxGain!: GainNode;
  private musicFilter!: BiquadFilterNode;
  private sfx: Partial<Record<SfxId, AudioBuffer>> = {};
  private buffers = new Map<string, { buf: AudioBuffer; correction: number }>();
  private current: AudioBufferSourceNode | null = null;
  private loopSource: AudioBufferSourceNode | null = null;
  musicVolume = 0.85;
  sfxVolume = 0.8;

  get available(): boolean {
    return this.ctx !== null;
  }

  /** À appeler dans un geste utilisateur (exigence des navigateurs mobiles). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    const ctx = new Ctor({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.musicFilter = ctx.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 20000;
    this.musicGain = ctx.createGain();
    this.musicGain.connect(this.musicFilter).connect(this.master);
    this.sfxGain = ctx.createGain();
    this.sfxGain.connect(this.master);
    this.applyVolumes();
    const bank = buildSfx(ctx.sampleRate);
    for (const [id, data] of Object.entries(bank) as Array<[SfxId, Float32Array]>) {
      const b = ctx.createBuffer(1, data.length, ctx.sampleRate);
      b.getChannelData(0).set(data);
      this.sfx[id] = b;
    }
    // un tampon silencieux débloque iOS
    const silent = ctx.createBufferSource();
    silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    silent.connect(ctx.destination);
    silent.start();
  }

  applyVolumes(): void {
    if (!this.ctx) return;
    this.musicGain.gain.value = this.musicVolume;
    this.sfxGain.gain.value = this.sfxVolume;
  }

  /** Charge et décode une musique ; mesure le silence initial du décodeur. */
  async load(id: string, url: string, expectedOnset: number, onProgress?: (k: number) => void): Promise<void> {
    if (!this.ctx || this.buffers.has(id)) return;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Musique introuvable : ${url}`);
    const total = Number(res.headers.get('content-length')) || 0;
    let data: ArrayBuffer;
    if (res.body && total && onProgress) {
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let got = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        got += value.length;
        onProgress(got / total);
      }
      const all = new Uint8Array(got);
      let o = 0;
      for (const c of chunks) { all.set(c, o); o += c.length; }
      data = all.buffer;
    } else data = await res.arrayBuffer();
    const buf = await this.ctx.decodeAudioData(data);
    const correction = onsetCorrection(detectOnset(buf.getChannelData(0), buf.sampleRate), expectedOnset);
    this.buffers.set(id, { buf, correction });
  }

  has(id: string): boolean {
    return this.buffers.has(id);
  }

  /** Lance une musique et renvoie une horloge calée dessus. */
  play(id: string, fromSongTime: number, offsetMs: number): SongClock | null {
    const ctx = this.ctx;
    const entry = this.buffers.get(id);
    if (!ctx || !entry) return null;
    this.stop();
    this.musicFilter.frequency.cancelScheduledValues(ctx.currentTime);
    this.musicFilter.frequency.value = 20000;
    const src = ctx.createBufferSource();
    src.buffer = entry.buf;
    src.connect(this.musicGain);
    const when = ctx.currentTime + 0.12;
    const bufferOffset = Math.max(0, fromSongTime + entry.correction);
    src.start(when, bufferOffset);
    this.current = src;
    const songAtStart = fromSongTime - Math.max(0, -(fromSongTime + entry.correction));
    return new AudioSongClock(ctx, when, songAtStart, offsetMs / 1000);
  }

  stop(): void {
    try { this.current?.stop(); } catch { /* déjà arrêtée */ }
    this.current = null;
  }

  /** Musique de menu en boucle sur un extrait. */
  loop(id: string, start: number, end: number): void {
    const ctx = this.ctx;
    const entry = this.buffers.get(id);
    if (!ctx || !entry || this.loopSource) return;
    const src = ctx.createBufferSource();
    src.buffer = entry.buf;
    src.loop = true;
    src.loopStart = start + entry.correction;
    src.loopEnd = end + entry.correction;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(0.7, ctx.currentTime + 1.5);
    src.connect(g).connect(this.musicGain);
    src.start(ctx.currentTime + 0.05, start + entry.correction);
    this.loopSource = src;
  }

  stopLoop(): void {
    try { this.loopSource?.stop(); } catch { /* rien */ }
    this.loopSource = null;
  }

  /** Balayage du filtre (fièvre, K.-O., pause). */
  sweep(freq: number, seconds: number): void {
    if (!this.ctx) return;
    const f = this.musicFilter.frequency;
    f.cancelScheduledValues(this.ctx.currentTime);
    f.setValueAtTime(f.value, this.ctx.currentTime);
    f.exponentialRampToValueAtTime(Math.max(40, freq), this.ctx.currentTime + seconds);
  }

  playSfx(id: SfxId, gain = 1, rate = 1): void {
    const ctx = this.ctx;
    const buf = this.sfx[id];
    if (!ctx || !buf || ctx.state !== 'running') return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    if (gain !== 1) {
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(g).connect(this.sfxGain);
    } else src.connect(this.sfxGain);
    src.start();
  }

  /** Bip de métronome planifié (calibration). */
  scheduleClick(at: number, accent: boolean): void {
    const ctx = this.ctx;
    const buf = this.sfx[accent ? 'decompte' : 'uiMove'];
    if (!ctx || !buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(this.sfxGain);
    src.start(at);
  }

  /** Temps de contexte actuellement entendu (compense la latence de sortie). */
  heardTime(): number {
    return heardTime(this.ctx as AudioContext);
  }

  suspend(): void { void this.ctx?.suspend(); }
  resume(): void { void this.ctx?.resume(); }
}

function heardTime(ctx: AudioContext): number {
  const ts = typeof ctx.getOutputTimestamp === 'function' ? ctx.getOutputTimestamp() : null;
  if (ts && ts.contextTime !== undefined && ts.performanceTime !== undefined && ts.contextTime > 0) {
    return ts.contextTime + (performance.now() - ts.performanceTime) / 1000;
  }
  return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
}

class AudioSongClock implements SongClock {
  private pausedAt: number | null = null;
  constructor(private readonly ctx: AudioContext, private readonly startCtx: number, private readonly songAtStart: number, private readonly offset: number) {}
  get paused(): boolean { return this.pausedAt !== null; }
  now(): number {
    if (this.pausedAt !== null) return this.pausedAt;
    return heardTime(this.ctx) - this.startCtx + this.songAtStart - this.offset;
  }
  fromPerf(perfMs: number): number {
    return this.now() - (performance.now() - perfMs) / 1000;
  }
  pause(): void {
    if (this.pausedAt !== null) return;
    this.pausedAt = this.now();
    void this.ctx.suspend();
  }
  resume(): void {
    if (this.pausedAt === null) return;
    this.pausedAt = null;
    void this.ctx.resume();
  }
}
