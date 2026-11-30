import { expect, test } from '@playwright/test';
import { collectErrors, seedSave, setHidden, state, waitScreen } from './helpers';

const ALL = ['boutique', 'docks', 'opera', 'club', 'tour'];

test('onglet caché : le combat se met en pause et attend « Reprendre »', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?muet=1&instant=1');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'titre');
  await page.click('#libre');
  await page.click('.morceau-carte[data-id="boutique"]');
  await waitScreen(page, 'combat');
  await page.waitForTimeout(500);
  await setHidden(page, true);
  await expect(page.locator('[data-ecran="pause"]')).toBeVisible();
  const t1 = (await state(page)).combat!.t;
  expect((await state(page)).combat!.pause).toBe(true);
  await page.waitForTimeout(500);
  await setHidden(page, false);
  await page.waitForTimeout(300);
  // de retour au premier plan, le jeu reste figé jusqu'à ce que le joueur reprenne
  expect((await state(page)).combat!.t).toBe(t1);
  await page.click('#reprendre');
  await page.waitForTimeout(400);
  const after = (await state(page)).combat!;
  expect(after.pause).toBe(false);
  expect(after.t).toBeGreaterThan(t1);
  expect(after.t - t1).toBeLessThan(1.5);
  expect(errors).toEqual([]);
});

test('le bot parfait termine le morceau le plus dur en Expert, rang S enregistré', async ({ page }) => {
  const errors = collectErrors(page);
  await seedSave(page, { version: 2, createdAt: 1, updatedAt: 1, cleared: ALL, seenIntro: true, seenEnding: true, records: {}, settings: { difficulty: 'expert' }, playSeconds: 0 });
  await page.goto('/?auto=1&vitesse=12&muet=1&instant=1');
  await waitScreen(page, 'titre');
  await page.click('#libre');
  await waitScreen(page, 'libre');
  await page.click('.morceau-carte[data-id="tour"]');
  await waitScreen(page, 'combat');
  await waitScreen(page, 'resultats', 120_000);
  await expect(page.locator('.resultats')).toHaveAttribute('data-victoire', 'true');
  await expect(page.locator('.rang')).toHaveText('S');
  const s = await state(page);
  expect(s.sauvegarde.records.tour?.expert?.stars).toBe(3);
  expect(errors).toEqual([]);
});

test('combat lancé onglet caché (musique chargée en arrière-plan) : il démarre en pause', async ({ page }) => {
  await page.goto('/?muet=1&instant=1');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'titre');
  await page.click('#libre');
  await waitScreen(page, 'libre');
  await setHidden(page, true);
  await page.locator('.morceau-carte[data-id="boutique"]').evaluate((e) => (e as HTMLElement).click());
  await waitScreen(page, 'combat');
  await page.waitForTimeout(800);
  const c = (await state(page)).combat!;
  expect(c.pause).toBe(true);
  expect(c.t).toBeLessThan(0.1);
  await setHidden(page, false);
  await expect(page.locator('[data-ecran="pause"]')).toBeVisible();
});
