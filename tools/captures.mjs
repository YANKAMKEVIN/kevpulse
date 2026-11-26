/* global process, window, localStorage, console */
// Captures d'écran de présentation : node tools/captures.mjs [url] [dossier]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const base = process.argv[2] ?? 'http://localhost:4173/';
const out = process.argv[3] ?? 'captures';
mkdirSync(out, { recursive: true });
const exe = process.env.PW_CHROMIUM;
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
const ecran = (page, n) => page.waitForFunction((x) => window.__kevpulse?.().ecran === x, n, { timeout: 60000 });
const versTitre = async (page) => {
  for (let i = 0; i < 120; i++) {
    const e = await page.evaluate(() => window.__kevpulse?.().ecran ?? null);
    if (e === 'titre') return;
    if (e === 'demarrage') await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
  }
  throw new Error('titre introuvable');
};
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` });

async function session(viewport, scale, fn) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.error('ERREUR', e.message));
  await fn(page);
  await ctx.close();
}

// Sauvegarde avec 3 chapitres gagnés, pour une carte vivante.
const save = () => {
  const payload = JSON.stringify({ version: 2, createdAt: 1, updatedAt: 1, cleared: ['boutique', 'docks', 'opera'], seenIntro: true, seenEnding: false,
    records: { boutique: { normal: { stars: 3, bestRank: 'S', bestScore: 98000 } }, docks: { normal: { stars: 3, bestRank: 'A', bestScore: 87000 } }, opera: { normal: { stars: 2, bestRank: 'B', bestScore: 71000 } } },
    settings: {}, playSeconds: 1200 });
  let h = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) { h ^= payload.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  localStorage.setItem('kevpulse.save', JSON.stringify({ sum: (h >>> 0).toString(16).padStart(8, '0'), data: payload }));
};

const only = process.env.SEUL;
const want = (n) => !only || only.split(',').includes(n);

await session({ width: 1280, height: 720 }, 1, async (page) => {
  await page.goto(base + '?muet=1');
  await page.evaluate(save);
  await page.reload();
  await ecran(page, 'demarrage');
  await page.waitForTimeout(600);
  if (want('demarrage')) await shot(page, '01-demarrage');
  await versTitre(page);
  await page.waitForTimeout(1200);
  if (want('titre')) await shot(page, '02-titre');
  await page.click('#jouer');
  await ecran(page, 'carte');
  await page.waitForTimeout(900);
  if (want('carte')) await shot(page, '03-carte');
  await page.goto(base + '?muet=1');
  await versTitre(page);
  await page.click('#libre');
  await ecran(page, 'libre');
  await page.waitForTimeout(700);
  if (want('libre')) await shot(page, '04-jeu-libre');
});

for (const [id, at, name] of [['club', 52, '05-combat-club'], ['opera', 40, '06-combat-opera'], ['tour', 30, '07-combat-tour'], ['docks', 20, '08-combat-docks']]) {
  if (!want(name.slice(3))) continue;
  await session({ width: 1280, height: 720 }, 1, async (page) => {
    await page.goto(base + '?muet=1&auto=1&instant=1');
    await page.evaluate(save);
    await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('kevpulse.save')); const d = JSON.parse(s.data); d.cleared = ['boutique', 'docks', 'opera', 'club']; const p = JSON.stringify(d); let h = 0x811c9dc5; for (let i = 0; i < p.length; i++) { h ^= p.charCodeAt(i); h = Math.imul(h, 0x01000193); } localStorage.setItem('kevpulse.save', JSON.stringify({ sum: (h >>> 0).toString(16).padStart(8, '0'), data: p })); });
    await page.reload();
    await versTitre(page);
    await page.click('#libre');
    await page.click(`.morceau-carte[data-id="${id}"]`);
    await ecran(page, 'combat');
    await page.waitForFunction((t) => (window.__kevpulse().combat?.t ?? 0) > t, at, { timeout: 120000 });
    await shot(page, name);
  });
}

if (want('dialogue')) await session({ width: 1280, height: 720 }, 1, async (page) => {
  await page.goto(base + '?muet=1');
  await versTitre(page);
  await page.click('#jouer');
  await ecran(page, 'dialogue');
  await page.waitForTimeout(2500);
  await shot(page, '09-dialogue');
});

if (want('resultats')) await session({ width: 1280, height: 720 }, 1, async (page) => {
  await page.goto(base + '?muet=1&auto=1&vitesse=16');
  await versTitre(page);
  await page.click('#libre');
  await page.click('.morceau-carte[data-id="boutique"]');
  await ecran(page, 'resultats');
  await page.waitForTimeout(1300);
  await shot(page, '10-resultats');
});

if (want('mobile')) await session({ width: 844, height: 390 }, 2, async (page) => {
  await page.goto(base + '?muet=1&auto=1&instant=1');
  await versTitre(page);
  await page.waitForTimeout(800);
  await shot(page, '11-mobile-titre');
  await page.click('#libre');
  await page.click('.morceau-carte[data-id="boutique"]');
  await ecran(page, 'combat');
  await page.waitForFunction(() => (window.__kevpulse().combat?.t ?? 0) > 30, null, { timeout: 120000 });
  await shot(page, '12-mobile-combat');
});

await browser.close();
