import { Rng } from '../core/rng';
import type { Chart, Lane } from '../chart/types';

export interface BotProfile {
  /** Écart-type de l'erreur de timing (s). */
  sigma: number;
  /** Probabilité d'oublier une note. */
  missRate: number;
  /** Utilise la fièvre dès qu'elle est prête. */
  useFever: boolean;
}

export const BOTS = {
  parfait: { sigma: 0, missRate: 0, useFever: true },
  expert: { sigma: 0.022, missRate: 0.02, useFever: true },
  moyen: { sigma: 0.045, missRate: 0.12, useFever: true },
  debutant: { sigma: 0.07, missRate: 0.35, useFever: false },
} satisfies Record<string, BotProfile>;

export type BotAction = { time: number; type: 'press' | 'release'; lane: Lane } | { time: number; type: 'fever' };

/** Planifie les gestes d'un joueur simulé (déterministe pour une graine donnée). */
export function planBot(chart: Chart, profile: BotProfile, seed = 1): BotAction[] {
  const rng = new Rng(seed);
  const actions: BotAction[] = [];
  const gauss = () => {
    const u = Math.max(1e-9, rng.next());
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng.next());
  };
  for (const n of chart.notes) {
    if (rng.next() < profile.missRate) continue;
    const t = n.time + gauss() * profile.sigma;
    actions.push({ time: t, type: 'press', lane: n.lane });
    const end = n.kind === 'hold' && n.end !== undefined ? n.end : t + 0.06;
    actions.push({ time: end, type: 'release', lane: n.lane });
  }
  actions.sort((a, b) => a.time - b.time);
  return actions;
}
