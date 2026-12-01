import '@fontsource/anton/400.css';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import '@fontsource/barlow/600.css';
import './ui/styles.css';
import './ui/grille.css';
import { Game } from './game/game';
import { parseParams } from './game/params';
import { initNatif, isNative } from './native/natif';

const canvas = document.getElementById('jeu') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const game = new Game(canvas, ui, parseParams(location.search));
(window as unknown as { __kevpulse: () => Record<string, unknown> }).__kevpulse = () => game.debug();
void game.boot();
// Appli Android et iOS : bouton retour (comme Échap) et passage en arrière-plan.
initNatif({ etatRetour: () => game.etatRetour(), retour: (a) => game.retour(a), veille: (c) => game.veille(c) });

// Dans l'appli, les fichiers sont déjà embarqués : pas de service worker.
if (!isNative() && 'serviceWorker' in navigator && import.meta.env.PROD && !location.search.includes('auto=1')) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('sw.js').catch(() => undefined));
}
