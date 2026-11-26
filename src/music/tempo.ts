/** Carte de tempo : changements de BPM aux débuts de mesure, swing optionnel. */
export interface TempoChange {
  bar: number;
  bpm: number;
}

export class TempoMap {
  private readonly barStarts: number[] = [];
  private readonly barBpm: number[] = [];

  constructor(
    changes: readonly TempoChange[],
    readonly totalBars: number,
    readonly leadIn = 0,
    readonly swing = 0,
  ) {
    if (changes.length === 0 || changes[0]?.bar !== 0) throw new Error('La carte de tempo doit commencer à la mesure 0');
    let t = leadIn;
    let ci = 0;
    for (let bar = 0; bar <= totalBars; bar++) {
      while (ci + 1 < changes.length && (changes[ci + 1] as TempoChange).bar <= bar) ci++;
      const bpm = (changes[ci] as TempoChange).bpm;
      this.barStarts.push(t);
      this.barBpm.push(bpm);
      t += (60 / bpm) * 4;
    }
  }

  bpmAt(bar: number): number {
    return this.barBpm[Math.min(Math.max(0, Math.floor(bar)), this.totalBars)] as number;
  }

  /** Durée d'une double croche (1/16) à la mesure donnée. */
  stepDur(bar: number): number {
    return 60 / this.bpmAt(bar) / 4;
  }

  /** Temps (s) d'une position (mesure, pas de 1/16, fraction possible). Applique le swing des croches. */
  time(bar: number, step = 0): number {
    const b = bar + Math.floor(step / 16);
    const s = step - Math.floor(step / 16) * 16;
    const start = this.barStarts[Math.min(b, this.totalBars)] as number;
    const sd = this.stepDur(b);
    let off = s * sd;
    const whole = Math.floor(s);
    if (this.swing > 0 && whole % 4 === 2 && s === whole) off += this.swing * sd;
    return start + off;
  }

  get duration(): number {
    return this.barStarts[this.totalBars] as number;
  }

  /** Position en temps fractionnaire (en battements) à un instant donné, pour les pulsations visuelles. */
  beatAt(t: number): number {
    if (t <= this.leadIn) return (t - this.leadIn) / (60 / this.bpmAt(0));
    let lo = 0;
    let hi = this.totalBars;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if ((this.barStarts[mid] as number) <= t) lo = mid;
      else hi = mid - 1;
    }
    const bar = Math.min(lo, this.totalBars - 1);
    const beatDur = 60 / this.bpmAt(bar);
    return bar * 4 + (t - (this.barStarts[bar] as number)) / beatDur;
  }
}
