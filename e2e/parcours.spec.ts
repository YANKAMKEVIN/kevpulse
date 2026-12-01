import { expect, test } from '@playwright/test';
import { collectErrors, state, waitScreen } from './helpers';

test('le bot termine toute l\'histoire, du prologue au générique', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?auto=1&vitesse=12&muet=1&instant=1');
  await waitScreen(page, 'titre');
  // Nouveau joueur : « Jouer » lance directement la leçon (premier chapitre), puis le prologue est
  // raconté après la victoire, avant la carte.
  await page.click('#jouer');
  await waitScreen(page, 'combat');
  await waitScreen(page, 'resultats', 90_000);
  await expect(page.locator('.resultats')).toHaveAttribute('data-victoire', 'true');
  await expect(page.locator('.rang')).toHaveText('S');
  await waitScreen(page, 'dialogue');
  await waitScreen(page, 'carte', 60_000);
  expect((await state(page)).sauvegarde.seenIntro).toBe(true);
  for (const chapter of ['docks', 'opera', 'club', 'tour']) {
    await waitScreen(page, 'carte');
    await expect(page.locator(`.epingle[data-id="${chapter}"]`)).toBeEnabled();
    await page.click(`.epingle[data-id="${chapter}"]`);
    await page.click('#combattre');
    await waitScreen(page, 'combat');
    await waitScreen(page, 'resultats', 90_000);
    await expect(page.locator('.resultats')).toHaveAttribute('data-victoire', 'true');
    await expect(page.locator('.rang')).toHaveText('S');
  }
  await waitScreen(page, 'credits', 60_000);
  const s = await state(page);
  expect(s.sauvegarde.cleared).toEqual(['boutique', 'docks', 'opera', 'club', 'tour']);
  expect(s.sauvegarde.seenEnding).toBe(true);
  for (const id of ['boutique', 'docks', 'opera', 'club', 'tour']) expect(s.sauvegarde.records[id]?.normal?.stars).toBe(3);
  // la progression survit au rechargement
  await page.reload();
  await waitScreen(page, 'titre');
  expect((await state(page)).sauvegarde.cleared).toHaveLength(5);
  expect(errors).toEqual([]);
});
