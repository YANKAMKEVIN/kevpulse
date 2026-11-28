import type { FullConfig } from '@playwright/test';

/**
 * Machine partagée : on vérifie que le serveur lancé sert bien KEVPULSE (et pas un autre jeu
 * qui occuperait le même port) avant de lancer la moindre campagne.
 */
export default async function globalSetup(config: FullConfig): Promise<void> {
  const base = config.projects[0]?.use.baseURL;
  if (!base) return;
  const html = await (await fetch(base)).text();
  if (!html.includes('<title>KEVPULSE</title>')) throw new Error(`${base} ne sert pas KEVPULSE : port occupé par une autre application ?`);
}
