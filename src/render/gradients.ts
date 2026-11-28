/**
 * Dégradés du canvas construits une seule fois par contexte de dessin.
 * Un dégradé ne dépend que de sa clé (et d'un éventuel paramètre numérique, ex. une hauteur) :
 * ce qui varie d'une image à l'autre (position, intensité) passe par une transformation ou par
 * `globalAlpha`, jamais par un nouveau dégradé.
 */
export type GradientFactory = (g: CanvasRenderingContext2D, n: number) => CanvasGradient;

const caches = new WeakMap<CanvasRenderingContext2D, Map<string, Map<number, CanvasGradient>>>();

export function cachedGradient(g: CanvasRenderingContext2D, key: string, make: GradientFactory, n = 0): CanvasGradient {
  let byKey = caches.get(g);
  if (!byKey) {
    byKey = new Map();
    caches.set(g, byKey);
  }
  let byN = byKey.get(key);
  if (!byN) {
    byN = new Map();
    byKey.set(key, byN);
  }
  let grad = byN.get(n);
  if (!grad) {
    grad = make(g, n);
    byN.set(n, grad);
  }
  return grad;
}

/** Nombre de dégradés en cache pour ce contexte (tests). */
export function gradientCacheSize(g: CanvasRenderingContext2D): number {
  let n = 0;
  for (const m of caches.get(g)?.values() ?? []) n += m.size;
  return n;
}
