import type { GameContext } from '../../game/context';
import { h, button, svg, ICONS, stars } from '../dom';
import { imageUrl } from '../../render/assets';
import { CHAPTERS, type Chapter } from '../../story/chapters';
import { CAST } from '../../story/cast';
import { isUnlocked, nextChapter, totalStars } from '../../story/progress';
import { songById } from '../../music/songs';
import { DIFFICULTIES, type Difficulty } from '../../chart/types';

const DIFF_LABEL: Record<Difficulty, string> = { facile: 'Facile', normal: 'Normal', expert: 'Expert' };

export function difficultyPicker(ctx: GameContext): HTMLElement {
  const wrap = h('div', { class: 'selecteur', role: 'group', 'aria-label': 'Difficulté' });
  const render = () => {
    wrap.replaceChildren(...DIFFICULTIES.map((d) => h('button', {
      'aria-pressed': String(ctx.save.settings.difficulty === d), 'data-nav': true, 'data-diff': d,
      onclick: () => { ctx.update((s) => ({ ...s, settings: { ...s.settings, difficulty: d } })); ctx.sfx('uiMove'); render(); },
    }, h('span', {}, DIFF_LABEL[d]))));
  };
  render();
  return wrap;
}

function sheet(ctx: GameContext, ch: Chapter): HTMLElement {
  const boss = CAST[ch.boss];
  const song = songById(ch.id);
  const rec = ctx.save.records[ch.id]?.[ctx.save.settings.difficulty];
  const go = () => {
    ctx.sfx('uiOk');
    const startFight = () => ctx.go.fight(ch.id, 'histoire', ctx.save.settings.difficulty);
    ctx.go.dialogue(ch.before, startFight, ch.background);
  };
  return h('aside', { class: 'fiche', style: `--c:${boss.color}`, 'aria-label': ch.district },
    h('div', { class: 'haut' },
      h('div', { class: 'medaillon', style: `background-image:url(${imageUrl(boss.portrait)})` }),
      h('div', {},
        h('div', { class: 'quartier' }, `Chapitre ${ch.number} · ${ch.district}`),
        h('h3', {}, boss.name),
        h('div', { class: 'titre-boss' }, boss.title))),
    h('div', { class: 'morceau' }, svg(ICONS.note), `« ${song.title} » — ${song.genre}`),
    h('div', { class: 'record' }, h('span', {}, rec ? `Record : ${rec.bestScore.toLocaleString('fr-FR')} · rang ${rec.bestRank}` : 'Pas encore affronté'), stars(rec?.stars ?? 0)),
    difficultyPicker(ctx),
    h('div', { class: 'actions' }, button('Combattre', go, { primary: true, id: 'combattre' })));
}

/** Carte de Basse-Lumière : un quartier par gardien, débloqués dans l'ordre. */
export function mapScreen(ctx: GameContext, focus?: string): HTMLElement {
  const save = ctx.save;
  let selected = CHAPTERS.find((c) => c.id === focus) ?? CHAPTERS.find((c) => c.id === nextChapter(save)) ?? CHAPTERS[CHAPTERS.length - 1] as Chapter;
  const zone = h('div', { class: 'zone' }, h('div', { class: 'plan', style: `background-image:url(${imageUrl('carte')})` }));
  const pins: HTMLButtonElement[] = [];
  let fiche: HTMLElement = sheet(ctx, selected);
  const select = (ch: Chapter) => {
    selected = ch;
    for (const p of pins) p.classList.toggle('choisi', p.dataset.id === ch.id);
    const nf = sheet(ctx, ch);
    fiche.replaceWith(nf);
    fiche = nf;
    ctx.sfx('uiMove');
  };
  const next = nextChapter(save);
  for (const ch of CHAPTERS) {
    const unlocked = isUnlocked(save, ch.id);
    const done = save.cleared.includes(ch.id);
    const pin = h('button', {
      class: `epingle${unlocked ? '' : ' verrou'}${done ? ' fait' : ''}${ch.id === next ? ' prochain' : ''}${ch === selected ? ' choisi' : ''}`,
      style: `left:${ch.map.x}%;top:${ch.map.y}%`, 'data-id': ch.id, 'data-nav': true, 'aria-label': `${ch.district}${unlocked ? '' : ' (verrouillé)'}`,
      disabled: !unlocked, onclick: () => select(ch),
    }, h('span', { class: 'nom' }, ch.district), h('span', { class: 'losange' }, unlocked ? h('b', {}, String(ch.number)) : svg(ICONS.lock)));
    pins.push(pin);
    zone.append(pin);
  }
  const back = h('button', { class: 'btn-icone', 'aria-label': 'Retour', 'data-nav': true, onclick: () => { ctx.sfx('uiBack'); ctx.go.title(); } }, svg(ICONS.back));
  const el = h('section', { class: 'ecran carte', 'data-ecran': 'carte' },
    h('div', { class: 'fond-trame' }),
    h('div', { class: 'contenu' },
      h('header', { class: 'entete' }, back, h('h2', {}, 'Basse-Lumière'), h('div', { class: 'etoiles-total' }, svg(ICONS.star, 'etoile on'), `${totalStars(save)} / 15`)),
      h('div', { class: 'corps' }, h('div', { class: 'cadre' }, zone), fiche)));
  queueMicrotask(() => (el.querySelector('#combattre') as HTMLElement | null)?.focus());
  return el;
}
