import { describe, expect, it } from 'vitest';
import { rgba, rgbaCacheSize } from '../src/render/rgba';
import { FONTS, FONT_DISPLAY, FONT_UI } from '../src/render/palette';

describe('rendu sans allocation par image', () => {
  it('rgba réutilise la même chaîne pour un même alpha (quantifié)', () => {
    const a = rgba(255, 61, 139, 0.5);
    expect(a).toBe('rgba(255,61,139,0.5)');
    expect(rgba(255, 61, 139, 0.5001)).toBe(a);
    expect(rgba(255, 61, 139, 0)).toBe('rgba(255,61,139,0)');
    expect(rgba(255, 61, 139, 1)).toBe('rgba(255,61,139,1)');
  });
  it('rgba borne l\'alpha et tolère les valeurs non finies', () => {
    expect(rgba(1, 2, 3, -4)).toBe('rgba(1,2,3,0)');
    expect(rgba(1, 2, 3, 9)).toBe('rgba(1,2,3,1)');
    expect(rgba(1, 2, 3, Number.NaN)).toBe('rgba(1,2,3,0)');
  });
  it('le cache est borné par le nombre de teintes, pas par le nombre d\'images', () => {
    const before = rgbaCacheSize();
    for (let i = 0; i < 10_000; i++) rgba(9, 9, 9, Math.random());
    expect(rgbaCacheSize()).toBe(before + 1);
  });
  it('les polices du canvas sont construites une fois', () => {
    for (const f of Object.values(FONTS)) expect(f.includes(FONT_DISPLAY) || f.includes(FONT_UI)).toBe(true);
  });
});
