import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PALETTE } from '../src/render/palette';
import { type Deficiency, type Rgb, contrast, deltaE, hex, simulate } from './support/vision';

const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8');
const grille = readFileSync(new URL('../src/ui/grille.css', import.meta.url), 'utf8');
const token = (name: string): Rgb => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`jeton introuvable : ${name}`);
  return hex(m[1]!);
};
/** Couleur à l'alpha composé sur un fond opaque. */
const over = (fg: Rgb, a: number, bg: Rgb): Rgb => fg.map((v, k) => v * a + bg[k]! * (1 - a)) as Rgb;
const DEFICIENCIES: Deficiency[] = ['protanopie', 'deutéranopie', 'tritanopie'];

describe('palette : lisibilité (4,5:1 au moins)', () => {
  it('les textes sur les fonds de nuit', () => {
    for (const bg of ['ink', 'ink-2', 'aubergine'] as const) {
      for (const fg of ['white', 'gold', 'turquoise', 'magenta', 'danger'] as const) {
        expect(contrast(token(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
      for (const fg of ['#b9a9ff', '#ff8a9e']) expect(contrast(hex(fg), token(bg)), `${fg} sur ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('les textes estompés, alpha composé sur la nuit la plus claire', () => {
    const bg = token('aubergine');
    for (const a of [0.85, 0.8, 0.75, 0.65]) expect(contrast(over(token('white'), a, bg), bg), `blanc à ${a}`).toBeGreaterThanOrEqual(4.5);
    expect(css).toMatch(/\.titre \.bas \{[^}]*color: rgba\(255,247,236,0\.85\)/);
  });
  it('les textes foncés sur les aplats de couleur (bouton principal, suite, noms des dialogues)', () => {
    for (const bg of ['gold', 'turquoise', 'magenta'] as const) expect(contrast(token('ink'), token(bg)), `encre sur ${bg}`).toBeGreaterThanOrEqual(4.5);
    for (const c of ['#ff8a3d', '#b26bff', '#ffe9b0']) expect(contrast(token('ink'), hex(c)), `encre sur ${c}`).toBeGreaterThanOrEqual(4.5);
  });
  it('le canvas et le CSS partagent la même palette', () => {
    expect(hex(PALETTE.gold)).toEqual(token('gold'));
    expect(hex(PALETTE.magenta)).toEqual(token('magenta'));
    expect(hex(PALETTE.turquoise)).toEqual(token('turquoise'));
  });
});

describe('palette : daltonisme (ΔE ≥ 10 en protanopie, deutéranopie et tritanopie)', () => {
  const pairs: Array<[string, Rgb, Rgb]> = [
    ['frappe (OR) / attaque (ROSE)', token('gold'), token('magenta')],
    ['parade (turquoise) / attaque (ROSE)', token('turquoise'), token('magenta')],
    ['frappe / parade', token('gold'), token('turquoise')],
    ['« bien » / « raté »', hex('#b9a9ff'), hex('#ff8a9e')],
    ['« parfait » / « raté »', token('gold'), hex('#ff8a9e')],
    ['« super » / « bien »', token('turquoise'), hex('#b9a9ff')],
  ];
  for (const [name, a, b] of pairs) {
    it(name, () => {
      for (const d of DEFICIENCIES) expect(deltaE(simulate(a, d), simulate(b, d)), `${name} en ${d}`).toBeGreaterThanOrEqual(10);
    });
  }
  it('jamais la couleur seule : chaque note a sa forme, chaque jugement son mot', () => {
    const notes = readFileSync(new URL('../src/render/highway.ts', import.meta.url), 'utf8');
    expect(notes).toMatch(/chevron/i);
    const scene = readFileSync(new URL('../src/game/fightScene.ts', import.meta.url), 'utf8');
    for (const word of ['PARFAIT', 'SUPER', 'BIEN', 'RATÉ']) expect(scene).toContain(`'${word}'`);
  });
  it('le guidage assombrit par filtre, pas par opacité animée', () => {
    expect(grille).toMatch(/\.guide\.eteint i \{ filter: brightness/);
    expect(grille).toMatch(/\.guide-premier \* \{ pointer-events: none; \}/);
  });
});
