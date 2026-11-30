import type { GameContext } from '../../game/context';
import { h, button, svg, ICONS, stars } from '../dom';
import { imageUrl } from '../../render/assets';
import { CHAPTERS, ENDING } from '../../story/chapters';
import { CAST } from '../../story/cast';
import { isUnlocked } from '../../story/progress';
import { songById } from '../../music/songs';
import { difficultyPicker } from './map';
import { logo } from './title';

/** Combat libre : tous les morceaux débloqués, records par difficulté. */
export function freePlayScreen(ctx: GameContext): HTMLElement {
  const grid = h('div', { class: 'grille-morceaux' });
  const render = () => {
    grid.replaceChildren(...CHAPTERS.map((ch) => {
      const song = songById(ch.id);
      const unlocked = isUnlocked(ctx.save, ch.id);
      const rec = ctx.save.records[ch.id]?.[ctx.save.settings.difficulty];
      return h('button', {
        class: `morceau-carte${unlocked ? '' : ' verrou'}`, 'data-nav': true, 'data-id': ch.id, disabled: !unlocked,
        style: `background-image:url(${imageUrl(CAST[ch.boss].sprite)}), url(${imageUrl(ch.background)});background-size:auto 78%, cover;background-position:center top 14%, center;background-repeat:no-repeat`,
        onclick: () => { ctx.sfx('uiOk'); ctx.go.fight(ch.id, 'libre', ctx.save.settings.difficulty); },
      },
      rec ? h('div', { class: 'rang-mini' }, rec.bestRank) : null,
      h('h3', {}, song.title),
      h('div', { class: 'genre' }, unlocked ? `${CAST[ch.boss].name} · ${song.genre}` : 'Verrouillé'),
      stars(rec?.stars ?? 0));
    }));
  };
  render();
  const picker = difficultyPicker(ctx);
  picker.addEventListener('click', () => render());
  return h('section', { class: 'ecran libre', 'data-ecran': 'libre' },
    h('div', { class: 'fond-trame' }),
    h('div', { class: 'contenu' },
      h('header', { class: 'entete' }, h('button', { class: 'btn-icone', 'aria-label': 'Retour', 'data-nav': true, onclick: () => { ctx.sfx('uiBack'); ctx.go.title(); } }, svg(ICONS.back)), h('h2', {}, 'Combat libre'), h('div', { style: 'margin-left:auto' }, picker)),
      grid));
}

export function endingScreen(ctx: GameContext): HTMLElement {
  ctx.update((s) => ({ ...s, seenEnding: true }));
  const lines = ENDING.map((t, i) => h('p', { class: 'ligne-fin', style: `animation-delay:${ctx.params.instant ? 0 : 0.6 + i * 2.2}s` }, t));
  const el = h('section', { class: 'ecran fin', 'data-ecran': 'fin' },
    h('div', { class: 'fond-image', style: `background-image:url(${imageUrl('fin')})` }),
    h('div', { class: 'contenu' }, ...lines,
      h('div', { style: 'margin-top:24px' }, button('Générique', () => ctx.go.credits(), { primary: true, id: 'generique' }))));
  if (ctx.params.auto) window.setTimeout(() => (el.querySelector('#generique') as HTMLElement | null)?.click(), 400);
  return el;
}

export function creditsScreen(ctx: GameContext): HTMLElement {
  return h('section', { class: 'ecran credits', 'data-ecran': 'credits' },
    h('div', { class: 'fond-trame' }),
    h('div', { class: 'contenu' },
      logo(),
      h('h3', {}, 'Une création'), h('div', {}, 'Kevin Creations'),
      h('h3', {}, 'Musique'), h('div', {}, '5 morceaux originaux composés et synthétisés par le moteur maison du jeu'),
      h('h3', {}, 'Illustrations'), h('div', {}, 'Direction artistique « néon peint », illustrations générées pour le jeu'),
      h('h3', {}, 'Polices'), h('div', {}, 'Anton, Barlow et Barlow Condensed (SIL Open Font License)'),
      h('div', { style: 'margin-top:26px' }, button('Retour au titre', () => ctx.go.title(), { primary: true, id: 'retour-titre', back: true }))));
}
