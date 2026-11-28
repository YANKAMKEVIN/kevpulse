/**
 * Couleurs translucides mises en cache : le rendu demande des dizaines de `rgba(…, alpha)` par image ;
 * plutôt que de fabriquer une chaîne à chaque fois, l'alpha est quantifié (1/64) et la chaîne réutilisée.
 */
const STEPS = 64;
const cache = new Map<number, string[]>();

export function rgba(r: number, g: number, b: number, a: number): string {
  const key = (r << 16) | (g << 8) | b;
  let row = cache.get(key);
  if (!row) {
    row = new Array<string>(STEPS + 1);
    cache.set(key, row);
  }
  const i = Math.round(Math.max(0, Math.min(1, Number.isFinite(a) ? a : 0)) * STEPS);
  return (row[i] ??= `rgba(${r},${g},${b},${+(i / STEPS).toFixed(4)})`);
}

/** Nombre de teintes en cache (tests). */
export const rgbaCacheSize = (): number => cache.size;
