import { expect, test, type Page } from '@playwright/test';
import { collectErrors, seedSave, state, waitScreen } from './helpers';

/** Joueur qui a déjà gagné la leçon (en combat libre) sans voir le prologue : « Jouer » ouvre le prologue puis la carte. */
const PROLOGUE_A_VOIR = { version: 3, createdAt: 1, updatedAt: 1, cleared: ['boutique'], seenIntro: false, seenEnding: false, records: {}, settings: {}, playSeconds: 0 };

/**
 * Commandes et titres visibles qui sortent de l'écran sans pouvoir y être ramenés : un élément placé
 * dans une zone qui défile (liste des morceaux, réglages) n'est pas compté, on peut le faire venir au doigt.
 */
const horsEcran = (page: Page) => page.evaluate(() => {
  const defile = (e: Element): boolean => {
    for (let p = e.parentElement; p; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight + 1) return true;
    }
    return false;
  };
  const racine = '.ecran:not(.sort), .voile';
  return [...document.querySelectorAll(`:is(${racine}) :is(button, input, h1, h2, h3, .rang, .etoiles)`)]
    .filter((e) => (e as HTMLElement).offsetParent !== null && !e.closest('.sort'))
    .map((e) => ({ e, r: e.getBoundingClientRect() }))
    .filter(({ e, r }) => {
      const dehors = r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1;
      // horizontalement, rien ne doit déborder ; verticalement, seulement hors d'une zone qui défile
      return r.left < -1 || r.right > innerWidth + 1 || (dehors && !defile(e));
    })
    .map(({ e, r }) => `${e.id || e.getAttribute('aria-label') || (e as HTMLElement).innerText.trim().slice(0, 24)} [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}]`);
});

const FORMATS: Array<[string, number, number]> = [['Pixel 7 en paysage', 915, 412], ['iPhone SE en paysage', 667, 375], ['téléphone debout', 412, 915]];

for (const [nom, w, hh] of FORMATS) {
  test(`${nom} : chaque écran des menus tient dans l'écran`, async ({ page }) => {
    const errors = collectErrors(page);
    await page.setViewportSize({ width: w, height: hh });
    // nouveau joueur : la leçon se lance sans dialogue ni carte ; on part d'un joueur qui doit encore voir le prologue
    await seedSave(page, PROLOGUE_A_VOIR);
    await page.goto('/?muet=1&instant=1');
    await page.tap('body');
    await waitScreen(page, 'titre');
    const verifie = async (ecran: string) => {
      await waitScreen(page, ecran);
      await page.waitForTimeout(450); // fin de l'animation d'entrée
      expect(await horsEcran(page), `${nom} · ${ecran}`).toEqual([]);
    };
    await verifie('titre');
    await page.tap('.ecran:not(.sort) #reglages');
    await verifie('reglages');
    await page.tap('.ecran:not(.sort) #calibrer');
    await verifie('calibration');
    await page.tap('.ecran:not(.sort) #termine');
    await waitScreen(page, 'reglages');
    await page.tap('.ecran:not(.sort) [aria-label="Retour"]');
    await page.tap('.ecran:not(.sort) #libre');
    await verifie('libre');
    await page.tap('.ecran:not(.sort) [aria-label="Retour"]');
    await page.tap('.ecran:not(.sort) #credits');
    await verifie('credits');
    await page.tap('.ecran:not(.sort) [data-retour]');
    await page.tap('.ecran:not(.sort) #jouer');
    await verifie('dialogue');
    await page.tap('#passer');
    await verifie('carte');
    // les cinq quartiers restent distincts sur le plan (avant : empilés en haut sur iPhone SE)
    const pins = await page.locator('.ecran:not(.sort) .epingle .losange').evaluateAll((els) => els.map((e) => {
      const r = e.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height };
    }));
    expect(pins).toHaveLength(5);
    for (let i = 0; i < pins.length; i++) {
      for (let j = i + 1; j < pins.length; j++) {
        const a = pins[i]!, b = pins[j]!;
        expect(Math.hypot(a.x - b.x, a.y - b.y), `quartiers ${i} et ${j}`).toBeGreaterThan(a.h * 0.8);
      }
    }
    expect(errors).toEqual([]);
  });
}

for (const [nom, w, hh] of FORMATS.slice(0, 2)) {
  test(`${nom} : l'écran de résultats montre verdict, étoiles, score et boutons`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: hh });
    // le bot gagne vite ; sans « instant », l'écran de résultats reste 3 s avant de continuer seul
    await page.goto('/?muet=1&auto=1&vitesse=16');
    await waitScreen(page, 'titre');
    await page.tap('#libre');
    await page.tap('.morceau-carte[data-id="boutique"]');
    await waitScreen(page, 'resultats', 60_000);
    await page.waitForTimeout(1200);
    await expect(page.locator('.resultats .verdict')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('.resultats .rang')).toBeInViewport({ ratio: 1 });
    expect(await horsEcran(page), nom).toEqual([]);
  });
}

test('téléphone debout pendant un combat : le combat attend, puis reprend à la main', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?muet=1&instant=1');
  await page.tap('body');
  await waitScreen(page, 'titre');
  await page.tap('#libre');
  await page.tap('.morceau-carte[data-id="boutique"]');
  await waitScreen(page, 'combat');
  await page.waitForTimeout(300);
  // on tourne le téléphone : « Tourne ton téléphone » couvre le combat, qui se met en pause
  await page.setViewportSize({ width: 412, height: 915 });
  await expect(page.locator('.tourner')).toBeVisible();
  await expect.poll(async () => (await state(page)).combat?.pause).toBe(true);
  const t = (await state(page)).combat!.t;
  await page.waitForTimeout(1500);
  const s = (await state(page)).combat!;
  expect(s.t).toBe(t);
  expect(s.ratees).toBe(0);
  // retour en paysage : la pause attend le joueur
  await page.setViewportSize({ width: 915, height: 412 });
  await expect(page.locator('.tourner')).toBeHidden();
  await expect(page.locator('[data-ecran="pause"]')).toBeVisible();
  expect(await horsEcran(page), 'menu de pause').toEqual([]);
  await page.tap('#reprendre');
  await expect.poll(async () => (await state(page)).combat!.t, { timeout: 5000 }).toBeGreaterThan(t + 0.2);
  expect(errors).toEqual([]);
});

test('combat lancé téléphone debout : il démarre en pause au lieu de défiler derrière le message', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto('/?muet=1&instant=1');
  await page.tap('body');
  await waitScreen(page, 'titre');
  await page.tap('#libre');
  await page.tap('.morceau-carte[data-id="boutique"]');
  await waitScreen(page, 'combat');
  await expect(page.locator('.tourner')).toBeVisible();
  await page.waitForTimeout(1500);
  const c = (await state(page)).combat!;
  expect(c.pause).toBe(true);
  expect(c.t).toBeLessThan(0.1);
});
