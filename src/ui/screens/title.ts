import type { GameContext } from '../../game/context';
import { h, button } from '../dom';
import { imageUrl } from '../../render/assets';
import { nextChapter } from '../../story/progress';

export function logo(): HTMLElement {
  const ecg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  ecg.setAttribute('class', 'ecg');
  ecg.setAttribute('viewBox', '0 0 560 60');
  ecg.innerHTML = '<path d="M0 30 H170 L188 30 L200 6 L214 54 L228 14 L240 40 L252 30 H330 L342 30 L352 18 L362 42 L372 30 H560"/>';
  return h('div', {},
    h('h1', { class: 'logo' }, h('span', { class: 'kev' }, 'KEV'), 'PULSE'),
    ecg,
    h('div', { class: 'slogan' }, 'Chaque coup tombe sur le temps'));
}

export function titleScreen(ctx: GameContext): HTMLElement {
  const save = ctx.save;
  const started = save.cleared.length > 0 || save.seenIntro;
  const next = nextChapter(save);
  const menu = h('nav', { class: 'menu', 'aria-label': 'Menu principal' },
    button(started ? (next ? 'Continuer l\'histoire' : 'Histoire') : 'Nouvelle partie', () => ctx.go.map(), { primary: true, id: 'jouer' }),
    button('Combat libre', () => ctx.go.freePlay(), { id: 'libre' }),
    button('Réglages', () => ctx.go.settings(() => ctx.go.title()), { id: 'reglages' }),
    button('Crédits', () => ctx.go.credits(), { id: 'credits' }),
  );
  return h('section', { class: 'ecran titre', 'data-ecran': 'titre' },
    h('div', { class: 'fond-image', style: `background-image:url(${imageUrl('key_art')})` }),
    h('div', { class: 'contenu' }, logo(), menu),
    h('div', { class: 'bas' }, 'v0.1 · Clavier D F J K · Manette · Tactile'));
}
