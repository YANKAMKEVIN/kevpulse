import { describe, expect, it } from 'vitest';
import { cachedGradient, gradientCacheSize } from '../src/render/gradients';
import { drawBackdrop, drawFighters, drawVignette } from '../src/render/stage';
import type { FightView } from '../src/render/view';
import type { Assets } from '../src/render/assets';

/** Faux contexte 2D : compte les dégradés créés et suit globalAlpha à travers save/restore. */
function fakeContext() {
  const counts = { linear: 0, radial: 0 };
  const stack: number[] = [];
  const target: Record<string, unknown> = {
    globalAlpha: 1,
    createLinearGradient: () => { counts.linear++; return { addColorStop: () => undefined }; },
    createRadialGradient: () => { counts.radial++; return { addColorStop: () => undefined }; },
    save: () => { stack.push(target.globalAlpha as number); },
    restore: () => { target.globalAlpha = stack.pop() ?? 1; },
  };
  const g = new Proxy(target, {
    get: (t, k: string) => (k in t ? t[k] : () => undefined),
    set: (t, k: string, v) => { t[k] = v; return true; },
  }) as unknown as CanvasRenderingContext2D;
  return { g, counts, stack };
}

function view(t: number, fever: boolean): FightView {
  return {
    t, dt: 1 / 60,
    fight: { feverActiveAt: () => fever, notes: [], phase: t > 1 ? 3 : 1, playerHp: 20 },
    tempo: { beatAt: (x: number) => x * 2 },
    hero: { id: 'kaia', name: 'Kaïa', color: '#2af5d2', sprite: 'kaia_garde' },
    boss: { id: 'pizzicato', name: 'Pizzicato', color: '#ff3d8b', sprite: 'boss' },
    background: 'fond', heroPose: 'frappe', heroPoseAt: t - 0.05, bossHitAt: t - 0.05, playerHitAt: t - 0.1, parryAt: t - 0.1,
    reducedMotion: false, koAt: 0,
  } as unknown as FightView;
}

const image = { width: 400, height: 600 };
const assets = { scaledTo: () => image, get: () => null } as unknown as Assets;
const noImages = { scaledTo: () => null, get: () => null } as unknown as Assets;

describe('dégradés du décor mis en cache', () => {
  it('cachedGradient construit une fois par clé, paramètre et contexte', () => {
    const a = fakeContext();
    const b = fakeContext();
    let made = 0;
    const make = (g: CanvasRenderingContext2D) => { made++; return g.createLinearGradient(0, 0, 0, 1); };
    const g1 = cachedGradient(a.g, 'x', make);
    expect(cachedGradient(a.g, 'x', make)).toBe(g1);
    cachedGradient(a.g, 'x', make, 2);
    cachedGradient(b.g, 'x', make);
    expect(made).toBe(3);
    expect(gradientCacheSize(a.g)).toBe(2);
    expect(gradientCacheSize(b.g)).toBe(1);
  });

  it('300 images de combat (fièvre, coups, rage) ne recréent aucun dégradé après la première', () => {
    const { g, counts } = fakeContext();
    const frame = (i: number) => {
      const v = view(i / 60, i % 120 > 60);
      drawBackdrop(g, v, i % 2 ? assets : noImages);
      drawFighters(g, v, assets);
      drawVignette(g, v);
    };
    for (let i = 0; i < 130; i++) frame(i);
    const after = counts.linear + counts.radial;
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThanOrEqual(12);
    for (let i = 130; i < 430; i++) frame(i);
    expect(counts.linear + counts.radial).toBe(after);
  });

  it('l\'intensité variable passe par globalAlpha, rendu à 1 après chaque couche', () => {
    const { g, stack } = fakeContext();
    const v = view(0.3, true);
    drawBackdrop(g, v, assets);
    expect(g.globalAlpha).toBe(1);
    drawVignette(g, v);
    expect(g.globalAlpha).toBe(1);
    drawFighters(g, v, assets);
    expect(g.globalAlpha).toBe(1);
    expect(stack).toHaveLength(0);
  });
});
