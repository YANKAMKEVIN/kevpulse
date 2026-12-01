import { expect, test, type Page } from '@playwright/test';
import { collectErrors, seedSave, state, waitScreen } from './helpers';

const PROLOGUE_A_VOIR = { version: 3, createdAt: 1, updatedAt: 1, cleared: ['boutique'], seenIntro: false, seenEnding: false, records: {}, settings: {}, playSeconds: 0 };
const SEEN = { version: 3, createdAt: 1, updatedAt: 1, cleared: [], seenIntro: true, seenEnding: false, records: {}, settings: {}, playSeconds: 0 };

async function toTitle(page: Page, query = '?muet=1&instant=1'): Promise<void> {
  await page.goto(`/${query}`);
  await waitScreen(page, 'demarrage');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'titre');
  await expect(live(page, '#jouer')).toBeFocused();
}

const replique = (page: Page) => page.locator('.dialogue .texte');
/** Élément de l'écran courant (l'écran précédent reste 220 ms dans la page pendant sa sortie). */
const live = (page: Page, sel: string) => page.locator(`.ecran:not(.sort) ${sel}`);

test('dialogue au clavier : Entrée et Espace affichent la réplique suivante (au lieu de sauter la scène), Échap passe', async ({ page }) => {
  const errors = collectErrors(page);
  // un nouveau joueur part droit à la leçon : le prologue s'ouvre pour qui ne l'a pas encore vu
  await seedSave(page, PROLOGUE_A_VOIR);
  await toTitle(page);
  await page.keyboard.press('Enter');
  await waitScreen(page, 'dialogue');
  await expect(replique(page)).toContainText('Basse-Lumière ne chante plus');
  await page.keyboard.press('Enter');
  await expect(replique(page)).toContainText('pigeons');
  expect((await state(page)).ecran).toBe('dialogue');
  await page.keyboard.press('Space');
  await expect(replique(page)).toContainText('Métronome');
  await expect(live(page, '#passer')).not.toBeFocused();
  await page.keyboard.press('Escape');
  await waitScreen(page, 'carte');
  expect((await state(page)).sauvegarde.seenIntro).toBe(true);
  expect(errors).toEqual([]);
});

test('Espace active le bouton qui a le focus, sans double validation', async ({ page }) => {
  await seedSave(page, SEEN);
  await toTitle(page);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(live(page, '#reglages')).toBeFocused();
  await page.keyboard.press('Space');
  await waitScreen(page, 'reglages');
  // interrupteur actionné une seule fois par Espace
  await live(page, '[aria-label="Contraste élevé"]').focus();
  await page.keyboard.press('Space');
  await expect(live(page, '[aria-label="Contraste élevé"]')).toHaveAttribute('aria-checked', 'true');
  expect((await state(page)).sauvegarde.settings.highContrast).toBe(true);
  await page.keyboard.press('Escape');
  await waitScreen(page, 'titre');
  await live(page, '#jouer').focus();
  await page.keyboard.press('Space');
  await waitScreen(page, 'carte');
  await expect(live(page, '#combattre')).toBeFocused();
});

test('curseurs au clavier : gauche/droite règlent la valeur sans quitter le curseur, haut/bas passent au suivant', async ({ page }) => {
  await seedSave(page, SEEN);
  await toTitle(page);
  await live(page, '#reglages').click();
  await waitScreen(page, 'reglages');
  const musique = live(page, '[aria-label="Musique"]');
  await musique.focus();
  const v0 = Number(await musique.inputValue());
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
  await expect(musique).toBeFocused();
  expect(Number(await musique.inputValue())).toBeCloseTo(v0 - 0.15, 5);
  expect((await state(page)).sauvegarde.settings.musicVolume).toBeCloseTo(v0 - 0.15, 5);
  await page.keyboard.press('ArrowRight');
  expect(Number(await musique.inputValue())).toBeCloseTo(v0 - 0.1, 5);
  await page.keyboard.press('ArrowDown');
  await expect(live(page, '[aria-label="Bruitages"]')).toBeFocused();
  // la valeur du curseur quitté n'a pas bougé
  expect(Number(await musique.inputValue())).toBeCloseTo(v0 - 0.1, 5);
});

test('Échap : quitte la calibration, ferme la pause du combat, revient du générique', async ({ page }) => {
  await seedSave(page, SEEN);
  await toTitle(page);
  await live(page, '#reglages').click();
  await live(page, '#calibrer').click();
  await waitScreen(page, 'calibration');
  await page.keyboard.press('Escape');
  await waitScreen(page, 'reglages');
  await page.keyboard.press('Escape');
  await waitScreen(page, 'titre');
  await live(page, '#credits').click();
  await waitScreen(page, 'credits');
  await page.keyboard.press('Escape');
  await waitScreen(page, 'titre');
  await live(page, '#libre').click();
  await live(page, '.morceau-carte[data-id="boutique"]').click();
  await waitScreen(page, 'combat');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-ecran="pause"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-ecran="pause"]')).toHaveCount(0);
  expect((await state(page)).combat?.pause).toBe(false);
});

/** Manette standard simulée : navigator.getGamepads renvoie une manette dont on presse les boutons. */
async function fakeGamepad(page: Page): Promise<(button: number) => Promise<void>> {
  await page.addInitScript(() => {
    const pad = { id: 'manette de test', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    (window as unknown as { __pad: typeof pad }).__pad = pad;
    Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad, null, null, null] });
  });
  // chaque état est tenu deux images au moins : le jeu interroge la manette une fois par image
  const frames = () => page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  const set = (b: number, down: boolean) => page.evaluate(([bi, d]) => {
    const p = (window as unknown as { __pad: { buttons: Array<{ pressed: boolean }> } }).__pad;
    (p.buttons[bi as number] as { pressed: boolean }).pressed = d as boolean;
  }, [b, down] as const);
  return async (button: number) => {
    await set(button, true);
    await frames();
    await set(button, false);
    await frames();
  };
}

test('manette dans les menus : croix, A pour valider, B pour revenir, Start pour la pause du combat', async ({ page }) => {
  const errors = collectErrors(page);
  await seedSave(page, SEEN);
  const press = await fakeGamepad(page);
  await toTitle(page);
  await press(13); // bas
  await expect(live(page, '#libre')).toBeFocused();
  await press(0); // A
  await waitScreen(page, 'libre');
  await press(1); // B
  await waitScreen(page, 'titre');
  await press(13);
  await press(13);
  await expect(live(page, '#reglages')).toBeFocused();
  await press(0);
  await waitScreen(page, 'reglages');
  await press(1);
  await waitScreen(page, 'titre');
  await press(12); // haut depuis le premier bouton : on boucle sur le dernier
  await expect(live(page, '#credits')).toBeFocused();
  await press(13);
  await expect(live(page, '#jouer')).toBeFocused();
  await press(0);
  await waitScreen(page, 'carte');
  await expect(live(page, '#combattre')).toBeFocused();
  await press(0);
  await waitScreen(page, 'dialogue');
  await press(1); // B passe le dialogue d'avant-combat
  await waitScreen(page, 'combat');
  await press(9); // Start
  await expect(page.locator('[data-ecran="pause"]')).toBeVisible();
  await expect(page.locator('#reprendre')).toBeFocused();
  await press(0); // A sur « Reprendre »
  await expect(page.locator('[data-ecran="pause"]')).toHaveCount(0);
  expect((await state(page)).combat?.pause).toBe(false);
  expect(errors).toEqual([]);
});
