import type { Page } from '@playwright/test';

export interface DebugState {
  ecran: string | null;
  sauvegarde: { cleared: string[]; seenIntro: boolean; guideDone: boolean; seenEnding: boolean; records: Record<string, Record<string, { stars: number; bestRank: string }>>; settings: Record<string, unknown> };
  combat: {
    t: number; boss: number; joueur: number; combo: number; statut: string; notes: number;
    pause: boolean; touchees: number; ratees: number;
    prochaine: { t: number; couloir: number; type: string } | null;
  } | null;
}

export const state = (page: Page): Promise<DebugState> => page.evaluate(() => (window as unknown as { __kevpulse: () => DebugState }).__kevpulse());

export async function waitScreen(page: Page, name: string, timeout = 60_000): Promise<void> {
  await page.waitForFunction((n) => (window as unknown as { __kevpulse?: () => { ecran: string | null } }).__kevpulse?.().ecran === n, name, { timeout });
}

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

/** Écrit une sauvegarde valide (enveloppe + somme de contrôle) avant le chargement du jeu. */
export async function seedSave(page: Page, data: Record<string, unknown>): Promise<void> {
  await page.addInitScript((d) => {
    if (sessionStorage.getItem('__seeded')) return;
    sessionStorage.setItem('__seeded', '1');
    const payload = JSON.stringify(d);
    let h = 0x811c9dc5;
    for (let i = 0; i < payload.length; i++) { h ^= payload.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    localStorage.setItem('kevpulse.save', JSON.stringify({ sum: (h >>> 0).toString(16).padStart(8, '0'), data: payload }));
  }, data);
}

/** Simule le passage de l'onglet en arrière-plan (ou son retour). */
export async function setHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((hd) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hd });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hd ? 'hidden' : 'visible') });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}
