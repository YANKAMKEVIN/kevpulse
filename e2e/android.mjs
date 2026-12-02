/**
 * Parcours complet de l'appli Android de KEVPULSE sur un vrai Android (émulateur de la CI ou
 * téléphone branché en USB) : installation, démarrage au doigt, polices embarquées, pont natif,
 * réglages, combat libre en paysage joué par le pilote du jeu (couloirs touchés au doigt), bouton retour (menus, pause,
 * reprise), arrière-plan (combat en pause), abandon, cadence d'images, puis sortie de l'appli.
 *
 * Lancer : npm run mobile:test -- [chemin/vers/app.apk]
 * (APK de debug par défaut : il autorise l'inspection de la WebView par adb)
 */
import { back, check, diag, finish, homeAndBack, inForeground, launch, measureFps, MIN_FPS, rotate, screenPoint, sh, shot, sleep, tapOn, until, VERSION } from './android-kit.mjs';

const APK = process.argv[2] || 'android/app/build/outputs/apk/debug/app-debug.apk';

// Prédicats exécutés dans la page : ils ne dépendent que de leur argument (sonde en lecture seule du jeu).
const ecran = (e) => window.__kevpulse?.().ecran === e;
const combat = (pause) => { const c = window.__kevpulse?.().combat; return !!c && c.pause === pause && c.statut === 'running'; };
const etat = (page) => page.evaluate(() => window.__kevpulse());

/** Toucher, puis attente du résultat ; sur l'émulateur lent un toucher se perd parfois : on réessaie. */
async function toucherVers(page, sel, libelle, fn, arg = null, ms = 8000) {
  for (let essai = 1; essai <= 3; essai++) {
    if (await page.evaluate((s) => (s.startsWith('text=') ? true : !!document.querySelector(s)), sel)) await tapOn(page, sel);
    if (await page.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false)) return check(true, libelle);
    console.log(`      essai ${essai} : ${libelle} pas encore là`);
  }
  await diag(libelle);
  return check(false, libelle);
}

/** Bouton retour, puis attente de l'état attendu. */
async function retourVers(page, libelle, fn, arg = null) {
  await back();
  if (await until(page, libelle, fn, 8000, arg)) return check(true, libelle);
  await diag(libelle);
  return check(false, libelle);
}

let error = null;
try {
  const t0 = Date.now();
  const page = await launch(APK);
  await until(page, 'le jeu a chargé', () => /Touche/.test(document.querySelector('.appel')?.textContent ?? ''), 120000);
  check(true, `appli ouverte et illustrations chargées en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // « Touche l’écran pour commencer » : un toucher au milieu de l'écran (déverrouille aussi le son).
  for (let essai = 1; essai <= 3 && !(await page.evaluate(() => window.__kevpulse().ecran === 'titre')); essai++) {
    const p = await screenPoint(page, await page.evaluate(() => innerWidth / 2), await page.evaluate(() => innerHeight / 2));
    await sh(`input tap ${p.x} ${p.y}`);
    await until(page, 'écran titre', ecran, 8000, 'titre');
  }
  check(await page.evaluate(() => window.__kevpulse().ecran === 'titre'), 'toucher au démarrage : écran titre');
  // Charge les polices depuis les fichiers de l'appli (elles ne sont lues qu'à leur premier usage).
  await page.evaluate(() => Promise.all(['400 20px Anton', '700 20px "Barlow Condensed"', '600 20px Barlow'].map((f) => document.fonts.load(f))).then(() => document.fonts.ready)).catch(() => {});
  check(
    await page.evaluate(() => ['Anton', 'Barlow Condensed', 'Barlow'].every((n) => [...document.fonts].some((f) => f.family.replace(/"/g, '') === n && f.status === 'loaded'))),
    'polices embarquées chargées (hors ligne)',
  );
  check(await page.evaluate(() => window.Capacitor?.isNativePlatform() && document.documentElement.classList.contains('natif')), 'pont natif Capacitor actif');
  check((await sh('logcat -d -s Capacitor/Console:*')).includes(`KEVPULSE natif prêt v${VERSION}`), `bouton retour branché (journal : « natif prêt v${VERSION} »)`);
  check(await page.evaluate(() => !navigator.serviceWorker?.controller), "pas de service worker dans l'appli (fichiers déjà embarqués)");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'portrait : aucun débordement horizontal');
  await sleep(1200);
  await shot('1-titre');

  // Réglages au doigt ; le retour ramène au titre (l'appli ne se ferme pas).
  await toucherVers(page, '#reglages', 'réglages au toucher', ecran, 'reglages');
  await retourVers(page, 'retour sur les réglages : titre', ecran, 'titre');

  // Pour le combat, le jeu repart avec son pilote parfait (?auto=1, comme les parcours du navigateur) :
  // sur l'émulateur lent, personne ne joue les notes et la partie serait perdue avant la fin des
  // vérifications de pause et d'arrière-plan. Les touchers et le bouton retour restent réels.
  await page.evaluate(() => location.replace('/?auto=1'));
  await until(page, 'relance avec le pilote : écran titre', ecran, 60000, 'titre');

  // Combat libre, téléphone tourné à l'horizontale (le combat se joue en paysage).
  await toucherVers(page, '#libre', 'combat libre au toucher', ecran, 'libre');
  await rotate(page, 1);
  const tenue = await page.evaluate(() => ({ w: innerWidth, h: innerHeight, paysage: innerWidth > innerHeight, overflow: document.documentElement.scrollWidth > innerWidth + 1 }));
  check(tenue.paysage && !tenue.overflow, `paysage : l'appli suit (${JSON.stringify(tenue)})`);
  await toucherVers(page, '.morceau-carte[data-id="boutique"]', 'premier morceau au toucher : le combat commence', combat, false, 60000);
  await sleep(1500);
  // Les quatre couloirs touchés au doigt : le combat suit (notes jugées, aucune erreur).
  const zone = await page.evaluate(() => { const r = document.querySelector('.zone-tactile').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  for (let i = 0; i < 8; i++) {
    const p = await screenPoint(page, zone.x + (zone.w * ((i % 4) + 0.5)) / 4, zone.y + zone.h * 0.6);
    await sh(`input tap ${p.x} ${p.y}`);
  }
  const c = (await etat(page)).combat;
  check(c?.statut === 'running' && !c.pause, `couloirs touchés au doigt : le combat continue (${JSON.stringify({ t: c?.t, touchees: c?.touchees, ratees: c?.ratees })})`);
  await shot('2-combat');
  const fps = await measureFps(page);
  check(fps >= MIN_FPS, `cadence en combat : ${fps.toFixed(0)} images/s (minimum ${MIN_FPS} sur l'émulateur)`);

  // Retour en combat : la pause (l'appli ne se ferme pas) ; encore : le combat reprend.
  await retourVers(page, "retour en combat : pause (l'appli ne se ferme pas)", combat, true);
  await shot('3-pause');
  await retourVers(page, 'retour sur la pause : le combat reprend', combat, false);

  // Arrière-plan (bouton accueil) pendant le combat : il attend en pause.
  await homeAndBack();
  // L'écran d'accueil d'Android se tient debout : on attend que l'appli soit revenue en paysage
  // (sinon l'invite « Tournez le téléphone » couvre le combat, comme sur un vrai téléphone).
  await rotate(page, 1);
  if (!check(await page.evaluate(() => window.__kevpulse().combat?.pause === true), 'après un passage en arrière-plan : le combat est en pause')) await diag('après accueil');

  // « Abandonner » au doigt : les morceaux ; le retour ramène au titre.
  await toucherVers(page, 'text=Abandonner', '« Abandonner » au toucher : les morceaux', ecran, 'libre');
  await retourVers(page, 'retour sur les morceaux : titre', ecran, 'titre');
  const boutons = await page.evaluate(() => ['jouer', 'libre', 'reglages'].every((id) => { const b = document.getElementById(id)?.getBoundingClientRect(); return !!b && b.width > 0 && b.left >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1; }));
  check(boutons, 'paysage : boutons du titre entiers à l\'écran');
  await shot('4-paysage');
  await rotate(page, 0);

  // Retour depuis le titre : l'appli se ferme.
  await sleep(800);
  await back();
  await sleep(2500);
  if (!check(!(await inForeground()), "retour depuis le titre : l'appli se ferme")) await diag('retour au titre');
} catch (err) {
  error = err;
}
await finish(error);
