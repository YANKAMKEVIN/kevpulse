export type Judgement = 'parfait' | 'super' | 'bien' | 'rate';

/** Fenêtres de jugement (s), symétriques autour de la note. */
export const WINDOWS = { parfait: 0.05, super: 0.095, bien: 0.14 } as const;

export function judge(dt: number): Judgement | null {
  const a = Math.abs(dt);
  if (a <= WINDOWS.parfait) return 'parfait';
  if (a <= WINDOWS.super) return 'super';
  if (a <= WINDOWS.bien) return 'bien';
  return null;
}

export const JUDGE_VALUE: Record<Judgement, number> = { parfait: 1, super: 0.75, bien: 0.45, rate: 0 };
export const JUDGE_SCORE: Record<Judgement, number> = { parfait: 300, super: 200, bien: 100, rate: 0 };

export type Rank = 'S' | 'A' | 'B' | 'C' | 'D';
export function rankFor(accuracy: number, won: boolean): Rank {
  if (!won) return 'D';
  if (accuracy >= 0.95) return 'S';
  if (accuracy >= 0.88) return 'A';
  if (accuracy >= 0.75) return 'B';
  return 'C';
}

export function starsFor(rank: Rank): 0 | 1 | 2 | 3 {
  return rank === 'S' ? 3 : rank === 'A' ? 2 : rank === 'D' ? 0 : 1;
}
