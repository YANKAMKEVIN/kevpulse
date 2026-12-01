import { expect, test } from '@playwright/test';
import { collectErrors, seedSave, setHidden, state, waitScreen } from './helpers';

/** Joueur qui a déjà gagné la leçon (en combat libre) sans voir le prologue : « Jouer » ouvre le prologue puis la carte. */
const PROLOGUE_A_VOIR = { version: 3, createdAt: 1, updatedAt: 1, cleared: ['boutique'], seenIntro: false, seenEnding: false, records: {}, settings: {}, playSeconds: 0 };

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

test('sur téléphone : des tapes en rythme touchent les notes', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?muet=1&instant=1');
  await page.tap('body');
  await waitScreen(page, 'titre');
  await page.tap('#libre');
  await page.tap('.morceau-carte[data-id="boutique"]');
  await waitScreen(page, 'combat');
  const box = (await page.locator('.zone-tactile').boundingBox())!;
  let attempts = 0;
  while (attempts < 8) {
    const c = (await state(page)).combat!;
    const next = c.prochaine;
    if (!next) break;
    const wait = (next.t - c.t) * 1000;
    if (wait > 4000) { await page.waitForTimeout(wait - 3000); continue; }
    // vise un peu avant la note pour absorber le délai d'envoi du toucher
    await page.waitForTimeout(Math.max(0, wait - 25));
    await page.touchscreen.tap(box.x + box.width * (next.couloir + 0.5) / 4, box.y + box.height * 0.6);
    attempts++;
    await page.waitForTimeout(60);
  }
  const s = (await state(page)).combat!;
  expect(attempts).toBe(8);
  expect(s.touchees).toBeGreaterThanOrEqual(5);
  expect(s.statut).toBe('running');
  // onglet caché sur téléphone : pause immédiate
  await setHidden(page, true);
  await expect(page.locator('[data-ecran="pause"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('sur téléphone : toute commande des menus offre au moins 44 px au doigt', async ({ page }) => {
  // Un nouveau joueur passe du titre à la leçon sans dialogue ni carte : on part donc d'un joueur
  // qui a encore le prologue à voir pour mesurer aussi le dialogue et la carte.
  await seedSave(page, PROLOGUE_A_VOIR);
  await page.goto('/?muet=1&instant=1');
  await page.tap('body');
  await waitScreen(page, 'titre');
  /** Commandes trop petites de l'écran courant (boutons, curseurs, interrupteurs). */
  const tooSmall = () => page.evaluate(() => [...document.querySelectorAll('.ecran:not(.sort) button, .ecran:not(.sort) input')]
    .filter((e) => (e as HTMLElement).offsetParent !== null)
    .map((e) => { const r = e.getBoundingClientRect(); return { n: e.id || e.getAttribute('aria-label') || (e as HTMLElement).innerText.trim(), w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter((c) => c.w < 44 || c.h < 44));
  const ecrans: Array<[string, string, string]> = [['titre', '', ''], ['reglages', '#reglages', 'reglages'], ['libre', '#libre', 'libre'], ['credits', '#credits', 'credits']];
  for (const [nom, bouton, ecran] of ecrans) {
    if (bouton) {
      await page.tap(`.ecran:not(.sort) ${bouton}`);
      await waitScreen(page, ecran);
    }
    expect(await tooSmall(), nom).toEqual([]);
    if (bouton) {
      await page.tap('.ecran:not(.sort) [aria-label="Retour"], .ecran:not(.sort) [data-retour]');
      await waitScreen(page, 'titre');
    }
  }
  await page.tap('.ecran:not(.sort) #jouer');
  await waitScreen(page, 'dialogue');
  await page.tap('#passer');
  await waitScreen(page, 'carte');
  expect(await tooSmall(), 'carte').toEqual([]);
});

test("sur téléphone : le toucher qui lance le jeu n'actionne pas le bouton du titre placé dessous", async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 }); // téléphone tenu droit : « Nouvelle partie » est au centre
  await page.goto('/?muet=1&instant=1');
  await expect(page.locator('.appel')).toHaveText(/Touchez/, { timeout: 60_000 });
  const vp = page.viewportSize()!;
  await page.touchscreen.tap(vp.width / 2, vp.height / 2);
  await waitScreen(page, 'titre');
  await page.waitForTimeout(800);
  expect((await state(page)).ecran).toBe('titre');
});
