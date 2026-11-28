import { Emitter } from '../core/emitter';
import type { Chart, ChartNote, Lane } from '../chart/types';
import type { TempoMap } from '../music/tempo';
import { BALANCE, comboMultiplier } from './balance';
import { judge, JUDGE_SCORE, JUDGE_VALUE, WINDOWS, type Judgement, rankFor, type Rank } from './judge';

export type FightStatus = 'running' | 'won' | 'lost';
export type LossReason = 'ko' | 'temps';

export interface NoteState {
  note: ChartNote;
  result: Judgement | null;
  /** Tenue en cours (touche enfoncée). */
  holding: boolean;
  holdDone: boolean;
}

export interface FightEvents extends Record<string, unknown> {
  judge: { note: ChartNote; result: Judgement; dt: number; time: number };
  damage: { target: 'player' | 'boss'; amount: number; time: number; source: 'strike' | 'hold' | 'counter' | 'guard' };
  feverReady: { time: number };
  feverStart: { time: number; until: number };
  feverEnd: { time: number };
  phase: { phase: 1 | 2 | 3; time: number };
  end: { status: Exclude<FightStatus, 'running'>; reason?: LossReason; time: number };
  holdBreak: { note: ChartNote; time: number };
}

export interface FightStats {
  parfait: number;
  super: number;
  bien: number;
  rate: number;
  maxCombo: number;
  score: number;
  accuracy: number;
  rank: Rank;
}

/** Valeur théorique maximale de dégâts d'une partition (sans fièvre), pour équilibrer les PV du boss. */
export function maxDamage(chart: Chart): number {
  let combo = 0;
  let dmg = 0;
  for (const n of chart.notes) {
    combo++;
    if (n.kind === 'guard') dmg += BALANCE.counterDamage;
    else dmg += BALANCE.strikeDamage * comboMultiplier(combo);
    if (n.kind === 'hold' && n.end !== undefined) dmg += (n.end - n.time) * BALANCE.holdBonusPerSecond;
  }
  return dmg;
}

/** Logique pure d'un combat rythmique : aucun accès au DOM, à l'audio ni à l'horloge. */
export class Fight extends Emitter<FightEvents> {
  readonly notes: NoteState[];
  readonly bossMaxHp: number;
  bossHp: number;
  playerHp: number = BALANCE.playerMaxHp;
  combo = 0;
  maxCombo = 0;
  score = 0;
  fever = 0;
  feverUntil = -1;
  status: FightStatus = 'running';
  lossReason: LossReason | undefined;
  endTime = 0;
  phase: 1 | 2 | 3 = 1;
  private cursor = 0;
  private readonly counts = { parfait: 0, super: 0, bien: 0, rate: 0 };
  private readonly holds = new Map<Lane, NoteState>();

  constructor(readonly chart: Chart, private readonly tempo: TempoMap) {
    super();
    this.notes = chart.notes.map((note) => ({ note, result: null, holding: false, holdDone: false }));
    this.bossMaxHp = Math.max(1, Math.round(maxDamage(chart) * BALANCE.bossHpRatio[chart.difficulty]));
    this.bossHp = this.bossMaxHp;
  }

  get feverActive(): boolean {
    return this.feverUntil > 0;
  }

  feverActiveAt(t: number): boolean {
    return this.feverUntil > 0 && t < this.feverUntil;
  }

  /** Avance la simulation jusqu'au temps de chanson t. */
  update(t: number): void {
    if (this.status !== 'running') return;
    if (this.feverUntil > 0 && t >= this.feverUntil) {
      this.feverUntil = -1;
      this.emit('feverEnd', { time: t });
    }
    while (this.cursor < this.notes.length) {
      const s = this.notes[this.cursor] as NoteState;
      if (s.result !== null) { this.cursor++; continue; }
      if (t - s.note.time > WINDOWS.bien) {
        this.resolve(s, 'rate', t - s.note.time, t);
        this.cursor++;
      } else break;
    }
    // garde : pas d'itérateur alloué à chaque image quand aucune tenue n'est en cours
    if (this.holds.size > 0) for (const [lane, s] of this.holds) {
      if (s.note.end !== undefined && t >= s.note.end) {
        this.holds.delete(lane);
        this.finishHold(s, s.note.end - s.note.time, t);
      }
    }
    if (this.status === 'running' && t >= this.chart.duration) this.finish('lost', t, 'temps');
  }

  /** Appui sur un couloir au temps t. Renvoie la note touchée, s'il y en a une. */
  press(lane: Lane, t: number): NoteState | null {
    if (this.status !== 'running') return null;
    let best: NoteState | null = null;
    for (let i = this.cursor; i < this.notes.length; i++) {
      const s = this.notes[i] as NoteState;
      if (s.note.time - t > WINDOWS.bien) break;
      if (s.result !== null || s.note.lane !== lane) continue;
      if (Math.abs(s.note.time - t) <= WINDOWS.bien) { best = s; break; }
    }
    if (!best) return null;
    const dt = t - best.note.time;
    const result = judge(dt) ?? 'bien';
    this.resolve(best, result, dt, t);
    if (best.note.kind === 'hold') {
      best.holding = true;
      this.holds.set(lane, best);
    }
    return best;
  }

  release(lane: Lane, t: number): void {
    const s = this.holds.get(lane);
    if (!s || s.note.end === undefined) return;
    this.holds.delete(lane);
    if (t >= s.note.end - WINDOWS.super) {
      this.finishHold(s, s.note.end - s.note.time, t);
    } else {
      s.holding = false;
      s.holdDone = true;
      this.emit('holdBreak', { note: s.note, time: t });
      this.finishHold(s, Math.max(0, t - s.note.time) * 0.5, t);
    }
  }

  activateFever(t: number): boolean {
    if (this.status !== 'running' || this.fever < 1 || this.feverActiveAt(t)) return false;
    this.fever = 0;
    const startBeat = this.tempo.beatAt(t);
    let until = t;
    while (this.tempo.beatAt(until) < startBeat + BALANCE.feverBeats) until += 0.05;
    this.feverUntil = until;
    this.playerHp = Math.min(BALANCE.playerMaxHp, this.playerHp + BALANCE.feverHeal);
    this.emit('feverStart', { time: t, until });
    return true;
  }

  stats(): FightStats {
    const c = this.counts;
    const judged = c.parfait + c.super + c.bien + c.rate;
    const accuracy = judged === 0 ? 0 : (c.parfait * JUDGE_VALUE.parfait + c.super * JUDGE_VALUE.super + c.bien * JUDGE_VALUE.bien) / judged;
    return { ...c, maxCombo: this.maxCombo, score: Math.round(this.score), accuracy, rank: rankFor(accuracy, this.status === 'won') };
  }

  private finishHold(s: NoteState, heldSeconds: number, t: number): void {
    s.holding = false;
    s.holdDone = true;
    const dmg = heldSeconds * BALANCE.holdBonusPerSecond * (this.feverActiveAt(t) ? BALANCE.feverMultiplier : 1);
    if (dmg > 0) this.hitBoss(dmg, t, 'hold');
  }

  private resolve(s: NoteState, result: Judgement, dt: number, t: number): void {
    s.result = result;
    this.counts[result]++;
    const fever = this.feverActiveAt(t);
    if (result === 'rate') {
      this.combo = 0;
      if (s.note.kind === 'guard' && !fever) this.hurtPlayer(BALANCE.guardHit[this.chart.difficulty], t);
      if (s.note.kind === 'hold') s.holdDone = true;
    } else {
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.score += JUDGE_SCORE[result] * comboMultiplier(this.combo) * (fever ? 1.5 : 1);
      if (!fever) {
        const wasReady = this.fever >= 1;
        const gain = s.note.kind === 'guard' && result === 'parfait' ? BALANCE.feverGain.guardParfait : BALANCE.feverGain[result];
        this.fever = Math.min(1, this.fever + gain);
        if (!wasReady && this.fever >= 1) this.emit('feverReady', { time: t });
      }
    }
    this.emit('judge', { note: s.note, result, dt, time: t });
    if (result === 'rate') return;
    const mult = fever ? BALANCE.feverMultiplier : 1;
    if (s.note.kind === 'guard') {
      if (result === 'parfait') this.hitBoss(BALANCE.counterDamage * mult, t, 'counter');
    } else {
      this.hitBoss(BALANCE.strikeDamage * JUDGE_VALUE[result] * comboMultiplier(this.combo) * mult, t, 'strike');
    }
  }

  private hitBoss(amount: number, t: number, source: 'strike' | 'hold' | 'counter'): void {
    if (this.status !== 'running') return;
    // garde ultime : le boss tient bon jusqu'à l'apothéose
    const floor = t < this.chart.koFrom ? 1 : 0;
    this.bossHp = Math.max(floor, this.bossHp - amount);
    this.emit('damage', { target: 'boss', amount, time: t, source });
    const ratio = this.bossHp / this.bossMaxHp;
    const phase: 1 | 2 | 3 = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
    if (phase > this.phase) {
      this.phase = phase;
      this.emit('phase', { phase, time: t });
    }
    if (this.bossHp <= 0) this.finish('won', t);
  }

  private hurtPlayer(amount: number, t: number): void {
    this.playerHp = Math.max(0, this.playerHp - amount);
    this.emit('damage', { target: 'player', amount, time: t, source: 'guard' });
    if (this.playerHp <= 0) this.finish('lost', t, 'ko');
  }

  private finish(status: 'won' | 'lost', t: number, reason?: LossReason): void {
    if (this.status !== 'running') return;
    this.status = status;
    this.endTime = t;
    this.lossReason = reason;
    this.holds.clear();
    this.emit('end', reason ? { status, reason, time: t } : { status, time: t });
  }
}
