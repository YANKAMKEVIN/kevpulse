import type { SongClock } from './clock';

/** Sous-ensemble d'AudioContext utilisé par l'horloge (injectable dans les tests). */
export interface AudioTimeSource {
  readonly currentTime: number;
  readonly state: AudioContextState | string;
  readonly outputLatency?: number;
  readonly baseLatency?: number;
  getOutputTimestamp?: () => AudioTimestamp;
  suspend(): Promise<void>;
  resume(): Promise<void>;
}

/**
 * Au-delà de cet écart (s) entre maintenant et l'horodatage de sortie, l'horodatage est périmé
 * (contexte suspendu, onglet en arrière-plan) : on ne l'extrapole plus.
 */
export const STALE_TIMESTAMP = 0.1;

/** Temps de contexte actuellement entendu (compense la latence de sortie). */
export function heardTime(ctx: AudioTimeSource, perfNow: number): number {
  const ts = typeof ctx.getOutputTimestamp === 'function' ? ctx.getOutputTimestamp() : null;
  if (ts && ts.contextTime !== undefined && ts.performanceTime !== undefined && ts.contextTime > 0) {
    const ahead = (perfNow - ts.performanceTime) / 1000;
    if (ahead >= 0 && ahead < STALE_TIMESTAMP) return ts.contextTime + ahead;
  }
  return ctx.currentTime - (ctx.outputLatency || ctx.baseLatency || 0);
}

/**
 * Horloge calée sur l'audio : l'horloge audio est la référence, jamais l'horloge de l'affichage.
 * - `offset` (s) : calibration du joueur, retranchée du temps entendu ;
 * - figée tant que le contexte n'est pas réellement en lecture (pause, reprise asynchrone,
 *   interruption système), pour ne jamais « sauter » des notes à la reprise ;
 * - monotone : un horodatage qui recule (gigue du pilote audio) ne fait pas reculer le jeu.
 */
export class AudioSongClock implements SongClock {
  private pausedAt: number | null = null;
  private last = -Infinity;

  constructor(
    private readonly ctx: AudioTimeSource,
    private readonly startCtx: number,
    private readonly songAtStart: number,
    private readonly offset: number,
    private readonly perfNow: () => number = () => performance.now(),
  ) {}

  get paused(): boolean {
    return this.pausedAt !== null;
  }

  private raw(): number {
    return heardTime(this.ctx, this.perfNow()) - this.startCtx + this.songAtStart - this.offset;
  }

  now(): number {
    if (this.pausedAt !== null) return this.pausedAt;
    if (this.ctx.state !== 'running' && this.last > -Infinity) return this.last;
    const t = Math.max(this.last, this.raw());
    this.last = t;
    return t;
  }

  fromPerf(perfMs: number): number {
    return this.now() - (this.perfNow() - perfMs) / 1000;
  }

  pause(): void {
    if (this.pausedAt !== null) return;
    this.pausedAt = this.now();
    void this.ctx.suspend();
  }

  resume(): void {
    if (this.pausedAt === null) return;
    // le contexte reprend de façon asynchrone : now() reste figé sur `last` tant qu'il n'est pas « running »
    this.last = this.pausedAt;
    this.pausedAt = null;
    void this.ctx.resume();
  }
}
