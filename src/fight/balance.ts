import type { Difficulty } from '../chart/types';

export const BALANCE = {
  playerMaxHp: 100,
  strikeDamage: 10,
  holdBonusPerSecond: 12,
  counterDamage: 3,
  comboCap: 100,
  feverGain: { parfait: 0.035, super: 0.02, bien: 0.008, guardParfait: 0.05 },
  feverBeats: 16,
  feverMultiplier: 2,
  feverHeal: 10,
  /** Part des dégâts maximum (sans fièvre) nécessaire pour mettre le boss K.-O. */
  bossHpRatio: { facile: 0.45, normal: 0.7, expert: 0.8 } satisfies Record<Difficulty, number>,
  guardHit: { facile: 6, normal: 9, expert: 12 } satisfies Record<Difficulty, number>,
} as const;

export const comboMultiplier = (combo: number): number => 1 + Math.min(combo, BALANCE.comboCap) / 200;
