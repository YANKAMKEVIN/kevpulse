import type { Chart } from '../chart/types';
import type { TempoMap } from '../music/tempo';
import { Fight, type FightStats } from './fight';
import { planBot, type BotProfile } from './bot';

export interface SimResult extends FightStats {
  status: Fight['status'];
  lossReason: Fight['lossReason'];
  endTime: number;
  bossHpLeft: number;
  playerHpLeft: number;
}

/** Joue un combat entier avec un bot, au pas fixe de 1/120 s. */
export function simulate(chart: Chart, tempo: TempoMap, profile: BotProfile, seed = 1): SimResult {
  const fight = new Fight(chart, tempo);
  const actions = planBot(chart, profile, seed);
  let ai = 0;
  const dt = 1 / 120;
  for (let t = 0; fight.status === 'running' && t < chart.duration + 1; t += dt) {
    while (ai < actions.length && (actions[ai]?.time ?? Infinity) <= t) {
      const a = actions[ai++];
      if (!a) break;
      if (a.type === 'press') fight.press(a.lane, a.time);
      else if (a.type === 'release') fight.release(a.lane, a.time);
    }
    if (profile.useFever && fight.fever >= 1) fight.activateFever(t);
    fight.update(t);
  }
  return {
    ...fight.stats(),
    status: fight.status,
    lossReason: fight.lossReason,
    endTime: fight.endTime,
    bossHpLeft: fight.bossHp,
    playerHpLeft: fight.playerHp,
  };
}
