/** Horloge de chanson : donne le temps musical courant et convertit l'horodatage des entrées. */
export interface SongClock {
  /** Temps de chanson (s) actuellement entendu. */
  now(): number;
  /** Convertit un `event.timeStamp` (ms, base performance.now) en temps de chanson. */
  fromPerf(perfMs: number): number;
  pause(): void;
  resume(): void;
  readonly paused: boolean;
}

/** Horloge virtuelle (sans audio) : tests automatisés et parcours accéléré du bot. */
export class VirtualClock implements SongClock {
  private base: number;
  private origin: number;
  private pausedAt: number | null = null;

  constructor(start: number, private readonly speed = 1, private readonly perfNow: () => number = () => performance.now()) {
    this.base = start;
    this.origin = this.perfNow();
  }
  get paused(): boolean {
    return this.pausedAt !== null;
  }
  now(): number {
    if (this.pausedAt !== null) return this.pausedAt;
    return this.base + ((this.perfNow() - this.origin) / 1000) * this.speed;
  }
  fromPerf(perfMs: number): number {
    return this.now() - ((this.perfNow() - perfMs) / 1000) * this.speed;
  }
  pause(): void {
    if (this.pausedAt === null) this.pausedAt = this.now();
  }
  resume(): void {
    if (this.pausedAt === null) return;
    this.base = this.pausedAt;
    this.origin = this.perfNow();
    this.pausedAt = null;
  }
}
