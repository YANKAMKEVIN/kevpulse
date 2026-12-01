import { expect, test } from '@playwright/test';
import { collectErrors, state, waitScreen } from './helpers';

const diskSave = (page: import('@playwright/test').Page) => page.evaluate(() => {
  const env = JSON.parse(localStorage.getItem('kevpulse.save') ?? 'null') as { data: string } | null;
  return env ? (JSON.parse(env.data) as { version: number; cleared: string[]; records: Record<string, unknown>; settings: Record<string, unknown> }) : null;
});

test('deux onglets ouverts : aucun n\'écrase la progression de l\'autre, l\'effacement est respecté', async ({ page, context }) => {
  const errorsB = collectErrors(page);
  // onglet B : ouvert d'abord, resté sur les menus
  await page.goto('/?muet=1&instant=1');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'titre');

  // onglet A : le bot gagne le premier chapitre en combat libre
  const tabA = await context.newPage();
  const errorsA = collectErrors(tabA);
  await tabA.goto('/?auto=1&vitesse=12&muet=1&instant=1');
  await waitScreen(tabA, 'titre');
  await tabA.click('#libre');
  await tabA.click('.morceau-carte[data-id="boutique"]');
  await waitScreen(tabA, 'resultats', 90_000);
  await waitScreen(tabA, 'libre'); // le bot valide l'écran de résultats tout seul
  await expect(tabA.locator('.morceau-carte:not(.verrou)')).toHaveCount(2);

  // B apprend la victoire sans recharger
  await expect.poll(async () => (await state(page)).sauvegarde.cleared).toEqual(['boutique']);
  await page.click('#libre');
  await waitScreen(page, 'libre');
  await expect(page.locator('.morceau-carte:not(.verrou)')).toHaveCount(2);

  // B change un réglage : sa sauvegarde périmée ne doit pas effacer la victoire de A
  await page.locator('[aria-label="Retour"]').click();
  await waitScreen(page, 'titre');
  await page.click('#reglages');
  await page.locator('[aria-label="Contraste élevé"]').click();
  let disk = await diskSave(page);
  expect(disk?.version).toBe(4); // format v4 : drapeau du premier geste guidé
  expect(disk?.cleared).toEqual(['boutique']);
  expect(disk?.settings.highContrast).toBe(true);
  expect(disk?.records.boutique).toBeTruthy();

  // B efface volontairement la progression : A suit, et ne la ressuscite pas en écrivant à son tour
  page.once('dialog', (d) => void d.accept());
  await page.click('#effacer');
  await expect.poll(async () => (await state(tabA)).sauvegarde.cleared).toEqual([]);
  await expect(tabA.locator('.morceau-carte:not(.verrou)')).toHaveCount(1); // écran redessiné
  await tabA.locator('[aria-label="Retour"]').click();
  await waitScreen(tabA, 'titre');
  await tabA.click('#reglages');
  await tabA.locator('[aria-label="Mouvements réduits"]').click();
  disk = await diskSave(page);
  expect(disk?.cleared).toEqual([]);
  expect(disk?.records).toEqual({});
  expect(disk?.settings).toMatchObject({ highContrast: true, reducedMotion: true });
  expect(errorsA).toEqual([]);
  expect(errorsB).toEqual([]);
});
