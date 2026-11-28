/** Calcul de la calibration audio (logique pure, testée). */

export const CALIBRATION = {
  bpm: 100,
  clicks: 16,
  tapsNeeded: 8,
  /** Bornes du réglage « Décalage audio » (ms). */
  minMs: -300,
  maxMs: 300,
  /** Un écart plus grand que ceci par rapport à la médiane est une frappe parasite (s). */
  outlier: 0.12,
} as const;

/**
 * Écart (s) entre une frappe entendue au temps de contexte `heard` et le clic le plus proche,
 * ou null si la frappe tombe hors de la série de clics.
 */
export function tapError(heard: number, start: number, beat: number, clicks: number = CALIBRATION.clicks): number | null {
  const k = Math.round((heard - start) / beat);
  if (k < 0 || k >= clicks) return null;
  return heard - (start + k * beat);
}

function median(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
}

/**
 * Décalage recommandé (ms, borné) à partir des écarts mesurés : moyenne des frappes proches
 * de la médiane, pour qu'une frappe ratée isolée ne fausse pas tout le réglage.
 */
export function offsetFromTaps(errors: readonly number[]): number | null {
  if (errors.length === 0) return null;
  const med = median(errors);
  const kept = errors.filter((e) => Math.abs(e - med) <= CALIBRATION.outlier);
  const avg = kept.reduce((a, b) => a + b, 0) / kept.length;
  const ms = Math.round(avg * 1000);
  return Math.max(CALIBRATION.minMs, Math.min(CALIBRATION.maxMs, ms)) + 0;
}
