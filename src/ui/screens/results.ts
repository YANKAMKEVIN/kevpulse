import type { GameContext } from '../../game/context';
import type { FightOutcome } from '../../game/fightScene';
import { h, button, stars } from '../dom';
import { imageUrl } from '../../render/assets';
import { starsFor } from '../../fight/judge';
import { recordResult } from '../../story/progress';
import { CHAPTERS } from '../../story/chapters';
import { CAST } from '../../story/cast';
import { afterLines } from '../../story/onboarding';
import { defeatLine, nextReward, performanceLine, winTitle } from '../../story/praise';

/** Compte animé d'un nombre (respecte le mode « mouvements réduits »). */
function countUp(el: HTMLElement, to: number, ms: number, instant: boolean): void {
  if (instant) { el.textContent = to.toLocaleString('fr-FR'); return; }
  const t0 = performance.now();
  const step = (now: number) => {
    const k = Math.min(1, (now - t0) / ms);
    el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))).toLocaleString('fr-FR');
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function resultsScreen(ctx: GameContext, o: FightOutcome): HTMLElement {
  const { newBest } = recordResult(ctx.save, o.chapter.id, o.difficulty, o.stats, o.won);
  const firstClear = o.won && !ctx.save.cleared.includes(o.chapter.id);
  // appliqué à la sauvegarde courante (éventuellement fusionnée avec celle d'un autre onglet)
  ctx.update((cur) => recordResult(cur, o.chapter.id, o.difficulty, o.stats, o.won).save);
  const s = o.stats;
  const instant = ctx.save.settings.reducedMotion || ctx.params.instant;
  const score = h('div', { class: 'score-final', 'data-score': String(s.score) }, '0');
  countUp(score, s.score, 1400, instant);
  const boss = CAST[o.chapter.boss];
  const isLast = o.chapter.id === CHAPTERS[CHAPTERS.length - 1]?.id;

  const proceed = () => {
    ctx.sfx('uiOk');
    if (o.mode === 'libre') { ctx.go.freePlay(); return; }
    if (o.won && firstClear) {
      const { lines, tellsPrologue } = afterLines(o.chapter, ctx.save.seenIntro);
      ctx.go.dialogue(lines, () => {
        if (tellsPrologue) ctx.update((cur) => ({ ...cur, seenIntro: true }));
        if (isLast) ctx.go.ending(); else ctx.go.map();
      }, o.chapter.background);
    } else ctx.go.map(o.chapter.id);
  };
  const retry = () => { ctx.sfx('uiOk'); ctx.go.fight(o.chapter.id, o.mode, o.difficulty); };

  const subtitle = o.won
    ? `${boss.name} vaincu · ${o.difficulty}`
    : o.reason === 'ko' ? 'Kaïa a mis un genou à terre' : `${boss.name} tient encore debout`;
  const pct = (s.accuracy * 100).toFixed(1).replace('.', ',');
  const nextCh = CHAPTERS[CHAPTERS.findIndex((c) => c.id === o.chapter.id) + 1];
  const suite = nextReward({ won: o.won, rank: s.rank, accuracy: s.accuracy, nextDistrict: nextCh?.district ?? null, firstClear, mode: o.mode });
  // Les éléments arrivent en file, toutes les 300 ms (--i), et ce qui attend le joueur vient en dernier.
  // Les boutons, eux, sont là tout de suite : on relance en un toucher sans attendre la fin de la file.
  let rankI = 0;
  const file = <T extends HTMLElement>(el: T): T => { el.classList.add('en-file'); el.style.setProperty('--i', String(rankI++)); return el; };
  const items: Array<HTMLElement | null> = o.won
    ? [
      file(h('h2', { class: 'verdict', 'data-testid': 'titre-verdict' }, winTitle(s))),
      file(h('div', { class: 'sous' }, subtitle)),
      file(stars(starsFor(s.rank))),
      file(score),
      newBest ? file(h('div', { class: 'nouveau-record' }, 'Nouveau record !')) : null,
      file(h('p', { class: 'exploit', 'data-testid': 'exploit' }, performanceLine(s, boss.name))),
      file(h('dl', { class: 'stats' },
        h('dt', {}, 'Parfait'), h('dd', { class: 'parfait' }, String(s.parfait)),
        h('dt', {}, 'Super'), h('dd', { class: 'super' }, String(s.super)),
        h('dt', {}, 'Bien'), h('dd', { class: 'bien' }, String(s.bien)),
        h('dt', {}, 'Raté'), h('dd', { class: 'rate' }, String(s.rate)),
        h('dt', {}, 'Combo max'), h('dd', {}, String(s.maxCombo)),
        h('dt', {}, 'Précision'), h('dd', {}, `${pct} %`))),
      file(h('p', { class: 'suite-recompense', 'data-testid': 'suite' }, suite)),
    ]
    : [
      file(h('h2', { class: 'verdict', 'data-testid': 'titre-verdict' }, 'Défaite')),
      file(h('div', { class: 'sous' }, subtitle)),
      file(h('p', { class: 'exploit pourquoi', 'data-testid': 'pourquoi' }, defeatLine(o.reason, boss.name))),
      file(score),
      file(h('p', { class: 'suite-recompense', 'data-testid': 'suite' }, suite)),
    ];
  const el = h('section', { class: `ecran resultats ${o.won ? 'victoire' : 'defaite'}`, 'data-ecran': 'resultats', 'data-victoire': String(o.won) },
    h('div', { class: 'fond-image', style: `background-image:url(${imageUrl(o.chapter.background)})` }),
    o.won ? h('div', { class: `rang ${s.rank}`, 'aria-label': `Rang ${s.rank}` }, s.rank) : null,
    h('div', { class: 'contenu' },
      h('div', { class: 'gauche' },
        ...items,
        h('div', { class: 'actions' },
          button(o.won ? 'Continuer' : 'Réessayer', o.won ? proceed : retry, { primary: true, id: 'continuer' }),
          o.won ? button('Rejouer', retry, { id: 'rejouer' }) : button(o.mode === 'libre' ? 'Morceaux' : 'Carte', () => (o.mode === 'libre' ? ctx.go.freePlay() : ctx.go.map(o.chapter.id)), { id: 'carte' }))),
      h('div', { class: 'droite' },
        h('img', { src: imageUrl(o.won ? 'kaia_victoire' : 'kaia_touchee'), alt: '', onerror: (e: Event) => ((e.target as HTMLElement).style.display = 'none') }))));
  queueMicrotask(() => (el.querySelector('#continuer') as HTMLElement | null)?.focus({ preventScroll: true }));
  if (ctx.params.auto) window.setTimeout(() => (el.querySelector('#continuer') as HTMLElement | null)?.click(), ctx.params.instant ? 300 : 3000);
  return el;
}
