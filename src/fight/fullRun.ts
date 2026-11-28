import type { Chart, ChartNote } from '../chart/types';
import type { TempoMap } from '../music/tempo';
import { Fight } from './fight';
import { BOTS, planBot } from './bot';
import type { Judgement } from './judge';

/** Nombre maximal de couloirs occupés en même temps : deux pouces sur téléphone. */
export const MAX_SIMULTANEOUS = 2;

export interface FullRunReport {
  notes: number;
  judged: number;
  counts: Record<Judgement, number>;
  maxCombo: number;
  /** Ids des notes que le bot parfait n'a pas réussi à jouer parfaitement. */
  missed: number[];
  playerHpLeft: number;
}

/**
 * Le bot parfait joue le morceau jusqu'à la dernière note, sans que le K.-O. n'arrête le combat
 * (le boss est rendu increvable) : chaque note de la partition est donc réellement jugée.
 */
export function perfectFullRun(chart: Chart, tempo: TempoMap): FullRunReport {
  const fight = new Fight({ ...chart, koFrom: Infinity }, tempo);
  const actions = planBot(chart, BOTS.parfait, 1);
  let ai = 0;
  const dt = 1 / 120;
  for (let t = 0; fight.status === 'running' && t < chart.duration + 1; t += dt) {
    while (ai < actions.length && (actions[ai]?.time ?? Infinity) <= t) {
      const a = actions[ai++];
      if (!a) break;
      if (a.type === 'press') fight.press(a.lane, a.time);
      else if (a.type === 'release') fight.release(a.lane, a.time);
    }
    fight.update(t);
  }
  const counts = { parfait: 0, super: 0, bien: 0, rate: 0 };
  const missed: number[] = [];
  let judged = 0;
  for (const s of fight.notes) {
    if (s.result === null) { missed.push(s.note.id); continue; }
    judged++;
    counts[s.result]++;
    if (s.result !== 'parfait' || (s.note.kind === 'hold' && !s.holdDone)) missed.push(s.note.id);
  }
  return { notes: chart.notes.length, judged, counts, maxCombo: fight.maxCombo, missed, playerHpLeft: fight.playerHp };
}

/**
 * Notes injouables par un humain sur téléphone : plus de deux couloirs à tenir ou frapper en même
 * temps, ou deux notes simultanées dans le même couloir.
 */
export function playabilityIssues(chart: Chart): string[] {
  const issues: string[] = [];
  const active: ChartNote[] = [];
  const notes = chart.notes;
  for (let i = 0; i < notes.length; ) {
    const t = (notes[i] as ChartNote).time;
    let j = i;
    while (j < notes.length && Math.abs((notes[j] as ChartNote).time - t) < 1e-6) j++;
    const group = notes.slice(i, j);
    // tenues encore enfoncées à cet instant
    for (let k = active.length - 1; k >= 0; k--) if (((active[k] as ChartNote).end ?? 0) <= t) active.splice(k, 1);
    const lanes = new Set<number>();
    for (const n of group) {
      if (lanes.has(n.lane)) issues.push(`notes ${group.map((g) => g.id).join(', ')} : deux notes au même instant dans le couloir ${n.lane}`);
      lanes.add(n.lane);
    }
    for (const a of active) if (lanes.has(a.lane)) issues.push(`note ${group[0]?.id} : couloir ${a.lane} déjà tenu par la tenue ${a.id}`);
    const busy = lanes.size + active.length;
    if (busy > MAX_SIMULTANEOUS) issues.push(`note ${group[0]?.id} à ${t.toFixed(2)} s : ${busy} couloirs à la fois`);
    for (const n of group) if (n.kind === 'hold' && n.end !== undefined) active.push(n);
    i = j;
  }
  return issues;
}
