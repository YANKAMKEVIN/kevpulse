import { expect, test, type Page } from '@playwright/test';
import { collectErrors, state, waitScreen } from './helpers';

/**
 * Frappe la cible `taps` fois, `delayMs` après chaque battement visible. Le battement est repéré par
 * la classe `bat` de la cible, posée par le jeu d'après l'horloge audio : la mesure attendue vaut donc
 * environ `delayMs` (plus le retard de détection, 0 à ~20 ms). Un délai proche d'un temps complet
 * (600 ms à 100 BPM) revient à frapper en avance sur le temps suivant.
 */
async function tapAfterBeats(page: Page, delayMs: number, taps: number): Promise<void> {
  await page.evaluate(({ delayMs, taps }) => new Promise<void>((resolve) => {
    const cible = document.querySelector('.cible') as HTMLElement;
    let scheduled = 0;
    let fired = 0;
    let was = cible.classList.contains('bat');
    const obs = new MutationObserver(() => {
      const now = cible.classList.contains('bat');
      if (now && !was && scheduled < taps) {
        scheduled++;
        if (scheduled >= taps) obs.disconnect();
        window.setTimeout(() => {
          cible.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
          if (++fired >= taps) resolve();
        }, delayMs);
      }
      was = now;
    });
    obs.observe(cible, { attributes: true, attributeFilter: ['class'] });
  }), { delayMs, taps });
}

const offset = async (page: Page): Promise<number> => (await state(page)).sauvegarde.settings.offsetMs as number;

test('calibration : retard puis avance mesurés, enregistrés et conservés au rechargement', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?instant=1');
  await waitScreen(page, 'demarrage');
  await page.keyboard.press('Enter'); // geste utilisateur : déverrouille l'audio
  await waitScreen(page, 'titre');
  await page.click('#reglages');
  await waitScreen(page, 'reglages');
  await page.click('#calibrer');
  await waitScreen(page, 'calibration');
  expect(await offset(page)).toBe(0);

  // 1) frappes en retard d'environ 60 ms
  await tapAfterBeats(page, 60, 8);
  await expect(page.locator('.calibration p')).toContainText('Calibration enregistrée');
  await expect(page.locator('.toast')).toContainText('Calibration enregistrée');
  const late = await offset(page);
  expect(late).toBeGreaterThanOrEqual(45);
  expect(late).toBeLessThanOrEqual(130);
  await expect(page.locator('.mesure')).toHaveText(`+${late} ms`);

  // une fois enregistrée, la mesure ne bouge plus, même avec des frappes en plus
  for (let i = 0; i < 3; i++) await page.locator('.cible').dispatchEvent('pointerdown');
  await page.keyboard.press('KeyJ');
  expect(await offset(page)).toBe(late);

  // 2) « Recommencer » : frappes en avance d'environ 80 ms sur le temps suivant
  await page.getByRole('button', { name: 'Recommencer' }).click();
  await tapAfterBeats(page, 520, 8);
  await expect(page.locator('.calibration p')).toContainText('Calibration enregistrée');
  const early = await offset(page);
  expect(early).toBeLessThan(0);
  expect(early).toBeGreaterThanOrEqual(-95);
  expect(late - early).toBeGreaterThanOrEqual(100);

  // retour aux réglages : le curseur affiche la nouvelle valeur
  await page.click('#termine');
  await waitScreen(page, 'reglages');
  // le texte affiche la mesure exacte ; le curseur (pas de 5 ms) se place sur le cran le plus proche
  await expect(page.locator('label.ligne', { has: page.locator('[aria-label="Décalage audio"]') }).locator('output')).toHaveText(`${early} ms`);
  const slider = Number(await page.locator('[aria-label="Décalage audio"]').inputValue());
  expect(Math.abs(slider - early)).toBeLessThanOrEqual(2.5);
  await page.reload();
  await page.keyboard.press('Enter');
  await waitScreen(page, 'titre');
  expect(await offset(page)).toBe(early);
  expect(errors).toEqual([]);
});

test('calibration sans son : le joueur est prévenu et le réglage reste intact', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?muet=1');
  await page.keyboard.press('Enter');
  await waitScreen(page, 'titre');
  await page.click('#reglages');
  await page.click('#calibrer');
  await waitScreen(page, 'calibration');
  await expect(page.locator('.calibration p')).toContainText('son est indisponible');
  for (let i = 0; i < 10; i++) await page.locator('.cible').dispatchEvent('pointerdown');
  expect(await offset(page)).toBe(0);
  await page.click('#termine');
  await waitScreen(page, 'reglages');
  expect(errors).toEqual([]);
});
