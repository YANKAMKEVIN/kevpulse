import { afterEach, describe, expect, it, vi } from 'vitest';
import { swallowNextClick } from '../src/ui/swallowClick';

/** Un bouton dans une page : le clic descend de la page (capture) au bouton. */
function page() {
  const root = new EventTarget();
  const clics: string[] = [];
  const clic = () => {
    const ev = new Event('click', { cancelable: true });
    // capture sur la page, puis le bouton si personne ne l'a arrêté
    let stopped = false;
    const orig = ev.stopPropagation.bind(ev);
    ev.stopPropagation = () => { stopped = true; orig(); };
    root.dispatchEvent(ev);
    if (!stopped) clics.push('bouton');
    return ev.defaultPrevented;
  };
  return { root, clics, clic };
}

describe("toucher de démarrage : le clic qui suit n'atteint pas le titre", () => {
  afterEach(() => vi.useRealTimers());

  it('le premier clic est avalé, le suivant passe', () => {
    const p = page();
    swallowNextClick(p.root);
    expect(p.clic()).toBe(true);
    expect(p.clics).toEqual([]);
    p.clic();
    expect(p.clics).toEqual(['bouton']);
  });

  it("sans clic dans le délai, plus rien n'est avalé", () => {
    vi.useFakeTimers();
    const p = page();
    swallowNextClick(p.root, 700);
    vi.advanceTimersByTime(701);
    p.clic();
    expect(p.clics).toEqual(['bouton']);
  });
});
