import { expect, test, type Page } from '@playwright/test';
import { seedSave, waitScreen } from './helpers';

/**
 * Captures de référence des menus (régénérer après un changement visuel VOULU :
 * `npx playwright test captures --update-snapshots`, puis relire les images de e2e/captures.spec.ts-snapshots/).
 * Mouvements réduits + animations coupées + polices chargées : l'image ne dépend pas du moment de la capture.
 */
const SAVE = {
  version: 3, createdAt: 1, updatedAt: 1, cleared: ['boutique', 'docks'], seenIntro: true, seenEnding: false, playSeconds: 0,
  records: { boutique: { normal: { stars: 3, bestRank: 'S', bestScore: 182_450, bestCombo: 140, clears: 2, plays: 2 } }, docks: { normal: { stars: 2, bestRank: 'A', bestScore: 151_200, bestCombo: 88, clears: 1, plays: 1 } } },
  settings: { reducedMotion: true },
};

async function ready(page: Page, ecran: string): Promise<void> {
  await waitScreen(page, ecran);
  await page.evaluate(() => document.fonts.ready);
  // l'écran précédent finit sa sortie (220 ms) et les images de fond sont décodées
  await page.waitForFunction(() => document.querySelectorAll('.ecran.sort').length === 0);
  await page.evaluate(async () => {
    const urls = [...document.querySelectorAll<HTMLElement>('.ecran *')].map((e) => getComputedStyle(e).backgroundImage).join(',').match(/url\("?[^")]+"?\)/g) ?? [];
    await Promise.all(urls.map((u) => new Promise<void>((r) => { const i = new Image(); i.onload = i.onerror = () => r(); i.src = u.slice(4, -1).replace(/"/g, ''); })));
  });
  await page.mouse.move(0, 719);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
}

const SHOT = { animations: 'disabled' as const, caret: 'hide' as const, maxDiffPixelRatio: 0.02 };

test('captures de référence des menus', async ({ page }) => {
  await seedSave(page, SAVE);
  await page.goto('/?muet=1&instant=1');
  await waitScreen(page, 'demarrage');
  await page.keyboard.press('Enter');
  await ready(page, 'titre');
  await expect(page).toHaveScreenshot('titre.png', SHOT);
  await page.click('#jouer');
  await ready(page, 'carte');
  await expect(page).toHaveScreenshot('carte.png', SHOT);
  await page.click('.ecran:not(.sort) [aria-label="Retour"]');
  await page.click('.ecran:not(.sort) #libre');
  await ready(page, 'libre');
  await expect(page).toHaveScreenshot('combat-libre.png', SHOT);
  await page.click('.ecran:not(.sort) [aria-label="Retour"]');
  await page.click('.ecran:not(.sort) #reglages');
  await ready(page, 'reglages');
  await expect(page).toHaveScreenshot('reglages.png', SHOT);
});
