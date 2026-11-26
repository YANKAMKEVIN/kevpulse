import { expect, test } from '@playwright/test';
import { collectErrors, state, waitScreen } from './helpers';

test('sur téléphone : zones tactiles, bouton pause et combat jouable au doigt', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?muet=1&instant=1');
  await page.tap('body');
  await waitScreen(page, 'titre');
  await page.tap('#libre');
  await page.tap('.morceau-carte[data-id="boutique"]');
  await waitScreen(page, 'combat');
  await expect(page.locator('.combat-ui.tactile .zone-tactile')).toBeVisible();
  const box = await page.locator('.zone-tactile').boundingBox();
  expect(box).not.toBeNull();
  for (let i = 0; i < 8; i++) await page.touchscreen.tap(box!.x + box!.width * ((i % 4) + 0.5) / 4, box!.y + box!.height * 0.6);
  const s = await state(page);
  expect(s.combat?.statut).toBe('running');
  await page.tap('.combat-ui .pause');
  await expect(page.locator('[data-ecran="pause"]')).toBeVisible();
  expect(errors).toEqual([]);
});
