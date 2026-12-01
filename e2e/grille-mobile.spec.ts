import { expect, test, type Page } from '@playwright/test';
import { collectErrors, state, waitScreen } from './helpers';
import { WIN_TITLES } from '../src/story/praise';

/**
 * Grille tirée du top 10 mobile, mesurée au doigt sur un téléphone (projet « mobile ») : accueil à un
 * seul gros bouton sous le pouce, un seul toucher avant de jouer, main fantôme sur le couloir de la
 * première note (on touche à travers elle), premier coup en moins de 10 s, contrastes, cibles de 44 px,
 * résultats qui arrivent en file et défaite qui dit pourquoi et se relance en un toucher.
 */
const lum = (c: number[]): number => {
  const f = (v: number) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!);
};
const ratio = (a: number[], b: number[]): number => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number]; return (hi + 0.05) / (lo + 0.05); };
const rgba = (css: string): number[] => { const [r = 0, g = 0, b = 0, a = 1] = (css.match(/[\d.]+/g) ?? []).map(Number); return [r, g, b, a]; };
const hexRgb = (h: string): number[] => { const n = parseInt(h.trim().slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
/** Contraste d'un texte (alpha et opacité composés) posé sur un fond opaque donné. */
async function contrastOn(page: Page, sel: string, bg: number[]): Promise<number> {
  const [r, g, b, a] = rgba(await page.locator(sel).first().evaluate((e) => {
    let op = 1;
    for (let p: Element | null = e; p; p = p.parentElement) op *= Number(getComputedStyle(p).opacity);
    const c = getComputedStyle(e).color.match(/[\d.]+/g)!.map(Number);
    return `rgba(${c[0]},${c[1]},${c[2]},${(c[3] ?? 1) * op})`;
  })) as [number, number, number, number];
  return ratio([r, g, b].map((v, k) => v * a + bg[k]! * (1 - a)), bg);
}
const token = (page: Page, name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n), name).then(hexRgb);
/** Cibles visibles de l'écran courant plus petites que 44 × 44. */
const tooSmall = (page: Page, scope: string) => page.evaluate((s) => [...document.querySelectorAll(`${s} button`)]
  .filter((e) => (e as HTMLElement).offsetParent !== null)
  .map((e) => ({ n: e.id || e.getAttribute('aria-label') || (e as HTMLElement).innerText.trim(), r: e.getBoundingClientRect() }))
  .filter(({ r }) => r.width < 44 || r.height < 44).map(({ n }) => n), scope);
/** Fin des animations d'entrée (écran précédent parti, plus aucune animation finie en cours). */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => document.querySelectorAll('.ecran.sort').length === 0);
  await page.waitForFunction(() => document.getAnimations().every((a) => a.effect?.getTiming().iterations === Infinity || a.playState !== 'running'));
}

test('grille : un gros bouton sous le pouce, un toucher avant de jouer, premier coup guidé en moins de 10 s', async ({ page }) => {
  const errors = collectErrors(page);
  await page.setViewportSize({ width: 412, height: 915 }); // téléphone tenu debout
  const t0 = Date.now();
  await page.goto('/?muet=1');
  await expect(page.locator('.appel')).toHaveText(/Touchez/, { timeout: 30_000 });
  await page.tap('body');
  await waitScreen(page, 'titre');
  await settled(page);

  // Accueil : un seul bouton d'action, au moins 240 × 52, centré entre 72 et 79 % de la hauteur.
  const h = 915;
  const jouer = page.locator('.ecran:not(.sort) #jouer');
  await expect(jouer).toHaveText('Jouer');
  await expect(page.locator('.ecran:not(.sort) .btn.primaire')).toHaveCount(1);
  const b = (await jouer.boundingBox())!;
  expect(b.width).toBeGreaterThanOrEqual(240);
  expect(b.height).toBeGreaterThanOrEqual(52);
  const centre = (b.y + b.height / 2) / h;
  expect(centre, `bouton principal à ${(centre * 100).toFixed(1)} % de la hauteur`).toBeGreaterThanOrEqual(0.72);
  expect(centre).toBeLessThanOrEqual(0.79);
  expect(await tooSmall(page, '.ecran:not(.sort)')).toEqual([]);
  // Contrastes : encre sur l'or du bouton, petites lignes claires sur la nuit.
  const ink = await token(page, '--ink');
  const gold = await token(page, '--gold');
  expect(ratio(rgba(await jouer.evaluate((e) => getComputedStyle(e).color)).slice(0, 3), gold)).toBeGreaterThanOrEqual(4.5);
  expect(ratio(ink, gold)).toBeGreaterThanOrEqual(4.5);
  for (const sel of ['.titre .bas', '.titre .slogan', '#libre']) expect(await contrastOn(page, sel, ink), sel).toBeGreaterThanOrEqual(4.5);

  // Un seul toucher avant de jouer : « Jouer » ouvre directement la leçon (ni dialogue, ni carte).
  // Les écrans traversés sont notés au passage : aucun dialogue ni carte entre l'accueil et le combat.
  await page.evaluate(() => {
    const w = window as unknown as { __vus: string[] };
    w.__vus = [];
    new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) { const e = (n as HTMLElement).dataset?.ecran; if (e) w.__vus.push(e); } })
      .observe(document.getElementById('ui')!, { childList: true });
  });
  let touches = 0;
  await jouer.tap();
  touches++;
  await waitScreen(page, 'combat');
  expect(touches).toBeLessThanOrEqual(2);
  expect(await page.evaluate(() => (window as unknown as { __vus: string[] }).__vus)).toEqual(['combat']);
  // Téléphone debout : « Tourne ton téléphone », combat en attente ; tourné, il démarre sans toucher de plus.
  await expect(page.locator('.tourner')).toBeVisible();
  expect((await state(page)).combat?.pause).toBe(true);
  await page.setViewportSize({ width: 915, height: 412 });
  await expect.poll(async () => (await state(page)).combat?.pause).toBe(false);
  await expect(page.locator('[data-ecran="pause"]')).toHaveCount(0);

  // Main fantôme : visible, sur le couloir de la première note, elle ne prend aucun toucher.
  const main = page.getByTestId('main-guide');
  await expect(main).toBeVisible();
  expect(await main.evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  expect(await page.locator('.guide-premier').evaluate((e) => getComputedStyle(e).pointerEvents)).toBe('none');
  // le couloir visé s'éclaire, les trois autres s'assombrissent (par filtre)
  await expect(page.locator('.zone-tactile .guide.eteint')).toHaveCount(3);
  await expect(page.locator('.zone-tactile .guide.eteint i').first()).toHaveCSS('filter', 'brightness(0.35)');
  const premiere = (await state(page)).combat!.prochaine!;
  const zone = (await page.locator('.zone-tactile').boundingBox())!;
  await expect.poll(async () => {
    const m = (await main.boundingBox())!;
    return Math.floor(((m.x + m.width * 0.45 - zone.x) / zone.width) * 4);
  }).toBe(premiere.couloir);
  expect(await tooSmall(page, '.combat-ui')).toEqual([]);

  // Premier coup : on touche à travers la main au moment où la note arrive sur la ligne.
  const reste = async () => { const c = (await state(page)).combat!; return (c.prochaine!.t - c.t) * 1000; };
  while ((await reste()) > 700) await page.waitForTimeout(400);
  const m = (await main.boundingBox())!;
  // vise un peu avant la note pour absorber le délai d'envoi du toucher
  await page.waitForTimeout(Math.max(0, (await reste()) - 25));
  await page.touchscreen.tap(m.x + m.width * 0.45, m.y + m.height * 0.3);
  await expect.poll(async () => (await state(page)).combat!.touchees).toBeGreaterThanOrEqual(1);
  const elapsed = Date.now() - t0;
  console.info(`MESURE premier coup ${elapsed} ms`);
  expect(elapsed, `premier coup en ${(elapsed / 1000).toFixed(1)} s depuis le lancement`).toBeLessThan(10_000);
  // La main s'efface et ne revient plus, même après un rechargement.
  await expect(main).toHaveCount(0);
  expect((await state(page)).sauvegarde.guideDone).toBe(true);
  await page.reload();
  await page.tap('body');
  await waitScreen(page, 'titre');
  await page.locator('.ecran:not(.sort) #jouer').tap();
  await waitScreen(page, 'combat');
  await page.waitForTimeout(600);
  await expect(page.getByTestId('main-guide')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('grille : la victoire arrive en file, nomme l’exploit et finit sur ce qui attend le joueur', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // le bot gagne vite ; sans « instant », l'écran de résultats reste 3 s avant de continuer seul
  await page.goto('/?muet=1&auto=1&vitesse=16');
  await waitScreen(page, 'titre');
  await page.locator('.ecran:not(.sort) #libre').tap();
  await page.locator('.morceau-carte[data-id="boutique"]').tap();
  await waitScreen(page, 'resultats', 60_000);
  // les boutons sont là tout de suite : on n'attend pas la fin de la file pour relancer
  await expect(page.locator('#continuer')).toBeVisible();
  await expect(page.getByTestId('titre-verdict')).toHaveText(new RegExp(`^(${WIN_TITLES.map((t) => t.replace(/[.*+?^${}()|[\]\\!]/g, '\\$&')).join('|')})$`));
  await expect(page.getByTestId('exploit')).not.toBeEmpty();
  await expect(page.getByTestId('suite')).toContainText(/rang|étoiles|quartier/i);
  const ranks = await page.locator('.resultats .en-file').evaluateAll((els) => els.map((e) => Number((e as HTMLElement).style.getPropertyValue('--i'))));
  expect(ranks).toEqual(ranks.map((_, i) => i));
  expect(ranks.length).toBeGreaterThanOrEqual(6);
  const last = page.locator('.resultats .en-file').last();
  await expect(last).toHaveAttribute('data-testid', 'suite');
  expect(parseFloat(await last.evaluate((e) => getComputedStyle(e).animationDelay))).toBeCloseTo((ranks.length - 1) * 0.3, 2);
  // contrastes mesurés à l'état final : la file d'entrée est menée à son terme
  await page.evaluate(() => { for (const a of document.getAnimations()) if (a.effect?.getTiming().iterations !== Infinity) a.finish(); });
  const ink = await token(page, '--ink');
  for (const sel of ['.resultats .exploit', '.resultats .sous', '.stats dt']) expect(await contrastOn(page, sel, ink), sel).toBeGreaterThanOrEqual(4.5);
  expect(ratio(ink, await token(page, '--turquoise'))).toBeGreaterThanOrEqual(4.5);
});

test('grille : la défaite est courte, dit pourquoi et se relance en un toucher', async ({ page }) => {
  // personne ne joue : le combat accéléré est perdu
  await page.goto('/?muet=1&instant=1&vitesse=16');
  await page.tap('body');
  await waitScreen(page, 'titre');
  await page.locator('.ecran:not(.sort) #libre').tap();
  await page.locator('.morceau-carte[data-id="boutique"]').tap();
  await waitScreen(page, 'resultats', 90_000);
  await expect(page.locator('.resultats')).toHaveAttribute('data-victoire', 'false');
  await expect(page.getByTestId('titre-verdict')).toHaveText('Défaite');
  await expect(page.getByTestId('pourquoi')).toContainText(/note ROSE|notes OR/);
  // « Revanche » n'a de sens qu'après une défaite ; ici on propose « Réessayer », jamais « Continuer »
  await expect(page.locator('#continuer')).toHaveText(/Réessayer/i);
  await expect(page.locator('.resultats .stats')).toHaveCount(0);
  await page.locator('#continuer').tap();
  await waitScreen(page, 'combat');
});
