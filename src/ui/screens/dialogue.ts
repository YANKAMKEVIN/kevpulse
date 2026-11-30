import type { GameContext } from '../../game/context';
import { h, button, typewriter } from '../dom';
import { imageUrl } from '../../render/assets';
import { CAST, type CharacterId } from '../../story/cast';
import type { Line } from '../../story/chapters';

/** Scène de dialogue façon roman graphique : portraits face à face, texte animé. */
export function dialogueScreen(ctx: GameContext, lines: Line[], onDone: () => void, background?: string): HTMLElement {
  const speakers = [...new Set(lines.map((l) => l.who))];
  const left: CharacterId = speakers.includes('kaia') ? 'kaia' : (speakers[0] as CharacterId);
  const right = speakers.find((s) => s !== left) ?? null;
  const portraitImg = (id: CharacterId, side: 'g' | 'd') =>
    h('img', { class: `portrait ${side}`, src: imageUrl(CAST[id].portrait), alt: CAST[id].name, 'data-qui': id, onerror: (e: Event) => ((e.target as HTMLElement).style.visibility = 'hidden') });
  const pl = portraitImg(left, 'g');
  const pr = right ? portraitImg(right, 'd') : null;
  const nom = h('div', { class: 'nom' });
  const texte = h('div', { class: 'texte', 'aria-live': 'polite' });
  const suite = h('div', { class: 'suite' });
  const boite = h('div', { class: 'boite' }, texte, suite);
  let i = -1;
  let typing = false;
  let finish: () => void = () => undefined;
  let closed = false;

  const close = () => {
    if (closed) return;
    closed = true;
    offNav();
    onDone();
  };
  const next = () => {
    if (typing) { finish(); return; }
    i++;
    if (i >= lines.length) { close(); return; }
    const line = lines[i] as Line;
    const c = CAST[line.who];
    nom.textContent = c.name;
    nom.style.setProperty('--c', c.color);
    boite.style.setProperty('--c', c.color);
    for (const p of [pl, pr]) p?.classList.toggle('parle', p.dataset.qui === line.who);
    suite.style.visibility = 'hidden';
    typing = true;
    ctx.sfx('uiMove');
    finish = typewriter(texte, line.text, ctx.params.instant ? 0 : 55, () => {
      typing = false;
      suite.style.visibility = 'visible';
      if (ctx.params.auto) window.setTimeout(() => { if (!closed && !typing) next(); }, ctx.params.instant ? 30 : 900);
    });
  };
  const offNav = ctx.input.on('nav', ({ dir }) => { if (dir === 'ok') next(); if (dir === 'back') close(); });
  const passer = button('Passer', close, { small: true, id: 'passer' });
  passer.classList.add('passer');
  // « Passer » ne prend pas le focus d'office : sinon la première pression sur Entrée (qui clique le
  // bouton actif) sautait toute la scène au lieu d'afficher la réplique suivante. Échap passe toujours.
  passer.removeAttribute('data-nav');
  passer.addEventListener('click', (e) => e.stopPropagation());
  const el = h('section', { class: 'ecran dialogue', 'data-ecran': 'dialogue', tabindex: -1, onclick: () => next() },
    background ? h('div', { class: 'fond-image', style: `background-image:url(${imageUrl(background)})` }) : h('div', { class: 'fond-trame' }),
    pl, pr, passer,
    h('div', { class: 'boite-wrap' }, nom, boite));
  queueMicrotask(() => {
    el.focus({ preventScroll: true });
    next();
  });
  return el;
}
