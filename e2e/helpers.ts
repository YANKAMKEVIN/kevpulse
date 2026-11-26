import type { Page } from '@playwright/test';

export interface DebugState {
  ecran: string | null;
  sauvegarde: { cleared: string[]; seenIntro: boolean; seenEnding: boolean; records: Record<string, Record<string, { stars: number; bestRank: string }>>; settings: Record<string, unknown> };
  combat: { t: number; boss: number; joueur: number; combo: number; statut: string; notes: number } | null;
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
