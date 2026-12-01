import type { GameContext } from '../../game/context';
import { h, button } from '../dom';
import { imageUrl } from '../../render/assets';
import { nextChapter } from '../../story/progress';
import { startsWithTutorial, TUTORIAL_ID } from '../../story/onboarding';
import { VERSION } from '../../native/version';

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

/**
 * Accueil à un seul gros bouton, sous le pouce (vers 75 % de la hauteur). Nouveau joueur : « Jouer »
 * lance directement la leçon (premier chapitre). Combat libre, réglages et crédits passent en
 * boutons discrets dessous.
 */
export function titleScreen(ctx: GameContext): HTMLElement {
  const save = ctx.save;
  const fresh = startsWithTutorial(save);
  const next = nextChapter(save);
  const play = fresh
    ? () => ctx.go.fight(TUTORIAL_ID, 'histoire', save.settings.difficulty)
    : () => ctx.go.map();
  const label = fresh ? 'Jouer' : next ? 'Continuer l\'histoire' : 'Histoire';
  const discret = (b: HTMLButtonElement): HTMLButtonElement => { b.classList.add('discret'); return b; };
  const menu = h('nav', { class: 'menu', 'aria-label': 'Menu principal' },
    h('div', { class: 'principal' }, button(label, play, { primary: true, id: 'jouer' })),
    h('div', { class: 'secondaires' },
      discret(button('Combat libre', () => ctx.go.freePlay(), { small: true, id: 'libre' })),
      discret(button('Réglages', () => ctx.go.settings(() => ctx.go.title()), { small: true, id: 'reglages' })),
      discret(button('Crédits', () => ctx.go.credits(), { small: true, id: 'credits' }))),
  );
  return h('section', { class: 'ecran titre', 'data-ecran': 'titre' },
    h('div', { class: 'fond-image', style: `background-image:url(${imageUrl('key_art')})` }),
    h('div', { class: 'contenu' }, logo()),
    menu,
    h('div', { class: 'bas' }, `v${VERSION} · Clavier D F J K · Manette · Tactile`));
}
