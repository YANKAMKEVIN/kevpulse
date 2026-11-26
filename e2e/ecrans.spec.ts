import { expect, test } from '@playwright/test';
import { collectErrors, state, waitScreen } from './helpers';

test('démarrage, menus et navigation au clavier', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?muet=1');
  await waitScreen(page, 'demarrage');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'titre');
  await expect(page.locator('.titre .logo')).toContainText('PULSE');
  await expect(page.locator('#jouer')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#libre')).toBeFocused();
  await page.click('#reglages');
  await waitScreen(page, 'reglages');
  await page.locator('[aria-label="Mouvements réduits"]').click();
  expect((await state(page)).sauvegarde.settings.reducedMotion).toBe(true);
  await page.locator('[data-diff="expert"]').first().click();
  expect((await state(page)).sauvegarde.settings.difficulty).toBe('expert');
  await page.keyboard.press('Escape');
  await waitScreen(page, 'titre');
  await page.click('#libre');
  await waitScreen(page, 'libre');
  await expect(page.locator('.morceau-carte')).toHaveCount(5);
  await expect(page.locator('.morceau-carte:not(.verrou)')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('un combat joué au clavier : frappes, pause, abandon', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?muet=1&instant=1');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'titre');
  await page.click('#libre');
  await page.click('.morceau-carte[data-id="boutique"]');
  await waitScreen(page, 'combat');
  // tape en rythme approximatif pendant quelques secondes
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press(['KeyD', 'KeyF', 'KeyJ', 'KeyK'][i % 4] as string);
    await page.waitForTimeout(150);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-ecran="pause"]')).toBeVisible();
  const t1 = (await state(page)).combat?.t ?? 0;
  await page.waitForTimeout(400);
  expect((await state(page)).combat?.t).toBe(t1);
  await page.click('#reprendre');
  await page.keyboard.press('KeyP');
  await page.getByRole('button', { name: 'Abandonner' }).click();
  await waitScreen(page, 'libre');
  expect(errors).toEqual([]);
});

test('une défaite est enregistrée sans débloquer la suite', async ({ page }) => {
  await page.goto('/?muet=1&instant=1&vitesse=16');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'titre');
  await page.click('#libre');
  await page.click('.morceau-carte[data-id="boutique"]');
  await waitScreen(page, 'resultats', 60_000);
  await expect(page.locator('.resultats')).toHaveAttribute('data-victoire', 'false');
  const s = await state(page);
  expect(s.sauvegarde.cleared).toEqual([]);
});

test('une sauvegarde corrompue est restaurée depuis la copie de secours', async ({ page }) => {
  await page.goto('/?muet=1');
  await page.evaluate(() => {
    const payload = JSON.stringify({ version: 2, createdAt: 1, updatedAt: 1, cleared: ['boutique'], seenIntro: true, seenEnding: false, records: {}, settings: {}, playSeconds: 0 });
    let h = 0x811c9dc5;
    for (let i = 0; i < payload.length; i++) { h ^= payload.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    const sum = (h >>> 0).toString(16).padStart(8, '0');
    localStorage.setItem('kevpulse.save.bak', JSON.stringify({ sum, data: payload }));
    localStorage.setItem('kevpulse.save', '{"sum":"00000000","data":"{}"}');
  });
  await page.reload();
  await page.keyboard.press('Enter');
  await waitScreen(page, 'titre');
  expect((await state(page)).sauvegarde.cleared).toEqual(['boutique']);
  await expect(page.locator('.toast')).toContainText('secours');
});
