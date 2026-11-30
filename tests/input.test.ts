import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Input, type InputEvents } from '../src/input/input';

/** Faux événement clavier (environnement Node, sans DOM). */
function key(target: EventTarget, type: 'keydown' | 'keyup', code: string, opts: { repeat?: boolean; on?: object } = {}): Event {
  const e = new Event(type, { cancelable: true });
  Object.assign(e, { code, repeat: opts.repeat ?? false });
  if (opts.on) Object.defineProperty(e, 'target', { value: opts.on });
  target.dispatchEvent(e);
  return e;
}

interface FakePad { buttons: Array<{ pressed: boolean }> }
let pads: Array<FakePad | null> = [];

function setup(): { win: EventTarget; input: Input; nav: InputEvents['nav'][]; log: string[] } {
  const win = new EventTarget();
  const input = new Input(win as unknown as Window);
  const nav: InputEvents['nav'][] = [];
  const log: string[] = [];
  input.on('nav', (n) => nav.push(n));
  input.on('press', ({ lane }) => log.push(`press${lane}`));
  input.on('release', ({ lane }) => log.push(`release${lane}`));
  input.on('fever', () => log.push('fever'));
  input.on('pause', () => log.push('pause'));
  return { win, input, nav, log };
}

beforeEach(() => {
  pads = [];
  vi.stubGlobal('navigator', { getGamepads: () => pads });
});
afterEach(() => vi.unstubAllGlobals());

describe('clavier dans les menus', () => {
  it('Entrée valide en laissant le navigateur cliquer le bouton (native) ; Espace demande au jeu de le faire', () => {
    const { win, nav } = setup();
    key(win, 'keydown', 'Enter');
    const space = key(win, 'keydown', 'Space');
    expect(nav).toEqual([{ dir: 'ok', native: true }, { dir: 'ok' }]);
    expect(space.defaultPrevented).toBe(true);
  });

  it('haut/bas déplacent le focus sans faire défiler ni changer un curseur', () => {
    const { win, nav } = setup();
    const up = key(win, 'keydown', 'ArrowUp');
    const down = key(win, 'keydown', 'ArrowDown');
    expect(nav.map((n) => n.dir)).toEqual(['up', 'down']);
    expect(up.defaultPrevented && down.defaultPrevented).toBe(true);
  });

  it('gauche/droite sur un curseur changent sa valeur au lieu de quitter le curseur', () => {
    const { win, nav } = setup();
    const slider = { tagName: 'INPUT', type: 'range' };
    const e = key(win, 'keydown', 'ArrowLeft', { on: slider });
    key(win, 'keydown', 'ArrowRight', { on: slider });
    expect(nav).toEqual([]);
    expect(e.defaultPrevented).toBe(false);
    key(win, 'keydown', 'ArrowLeft', { on: { tagName: 'BUTTON' } });
    expect(nav.map((n) => n.dir)).toEqual(['left']);
  });

  it('Échap et P reviennent en arrière dans les menus, mettent en pause en combat', () => {
    const { win, input, nav, log } = setup();
    key(win, 'keydown', 'Escape');
    key(win, 'keydown', 'KeyP');
    expect(nav.map((n) => n.dir)).toEqual(['back', 'back']);
    input.enabled = true;
    key(win, 'keydown', 'Escape');
    expect(log).toEqual(['pause']);
    expect(nav).toHaveLength(2);
  });

  it('les touches de couloir ne naviguent pas dans les menus et frappent en combat', () => {
    const { win, input, nav, log } = setup();
    key(win, 'keydown', 'KeyD');
    expect(nav).toEqual([]);
    input.enabled = true;
    key(win, 'keydown', 'KeyD');
    key(win, 'keydown', 'KeyD', { repeat: true });
    key(win, 'keyup', 'KeyD');
    key(win, 'keydown', 'ArrowUp');
    key(win, 'keydown', 'Space');
    expect(log).toEqual(['press0', 'release0', 'press2', 'fever']);
    expect(nav).toEqual([]);
  });

  it('perdre le focus de la fenêtre relâche les touches tenues', () => {
    const { win, input, log } = setup();
    input.enabled = true;
    key(win, 'keydown', 'KeyJ');
    win.dispatchEvent(new Event('blur'));
    expect(log).toEqual(['press2', 'release2']);
  });
});

describe('manette', () => {
  const pad = (): FakePad => ({ buttons: Array.from({ length: 17 }, () => ({ pressed: false })) });

  it('dans les menus : croix = déplacement, A = valider, B = retour, Start = valider', () => {
    const { input, nav } = setup();
    const p = pad();
    pads = [null, p];
    const tap = (b: number) => { (p.buttons[b] as { pressed: boolean }).pressed = true; input.pollGamepads(); input.pollGamepads(); (p.buttons[b] as { pressed: boolean }).pressed = false; input.pollGamepads(); };
    tap(13); tap(12); tap(14); tap(15); tap(0); tap(1); tap(9);
    expect(nav.map((n) => n.dir)).toEqual(['down', 'up', 'left', 'right', 'ok', 'back', 'ok']);
    expect(nav.every((n) => !n.native)).toBe(true);
  });

  it('en combat : boutons = couloirs (appui et relâche), gâchette = Fièvre, Start = pause', () => {
    const { input, nav, log } = setup();
    const p = pad();
    pads = [p];
    input.enabled = true;
    (p.buttons[0] as { pressed: boolean }).pressed = true;
    input.pollGamepads();
    (p.buttons[0] as { pressed: boolean }).pressed = false;
    (p.buttons[7] as { pressed: boolean }).pressed = true;
    input.pollGamepads();
    (p.buttons[9] as { pressed: boolean }).pressed = true;
    input.pollGamepads();
    expect(log).toEqual(['press1', 'release1', 'fever', 'pause']);
    expect(nav).toEqual([]);
  });

  it('sans manette : rien ne se passe, et hasGamepad le dit', () => {
    const { input, nav, log } = setup();
    expect(Input.hasGamepad()).toBe(false);
    input.pollGamepads();
    expect(nav.length + log.length).toBe(0);
    pads = [null, pad()];
    expect(Input.hasGamepad()).toBe(true);
    vi.stubGlobal('navigator', {});
    expect(Input.hasGamepad()).toBe(false);
    input.pollGamepads();
  });

  it('interroger la manette à chaque image n\'envoie rien tant qu\'aucun bouton ne change', () => {
    const { input, nav } = setup();
    const p = pad();
    pads = [p];
    (p.buttons[13] as { pressed: boolean }).pressed = true;
    for (let i = 0; i < 60; i++) input.pollGamepads();
    expect(nav).toHaveLength(1);
  });
});

describe('tactile', () => {
  /** Zone tactile de 400 px de large : 4 bandes de 100 px. */
  function zone(): EventTarget & { getBoundingClientRect: () => { left: number; width: number } } {
    return Object.assign(new EventTarget(), { getBoundingClientRect: () => ({ left: 0, width: 400 }) });
  }
  function pointer(z: EventTarget, type: string, id: number, x: number): Event {
    const e = new Event(type, { cancelable: true });
    Object.assign(e, { pointerId: id, clientX: x });
    z.dispatchEvent(e);
    return e;
  }

  it('chaque doigt frappe sa bande et relâche la même, même s\'il glisse ensuite', () => {
    const { input, log } = setup();
    const z = zone();
    input.bindTouch(z as unknown as HTMLElement);
    pointer(z, 'pointerdown', 1, 50);
    expect(log).toEqual([]); // hors combat, les touchers ne frappent pas
    input.enabled = true;
    const down = pointer(z, 'pointerdown', 1, 50);
    pointer(z, 'pointerdown', 2, 390);
    pointer(z, 'pointerup', 1, 380);
    pointer(z, 'pointercancel', 2, 0);
    pointer(z, 'pointerleave', 3, 0);
    expect(down.defaultPrevented).toBe(true);
    expect(log).toEqual(['press0', 'press3', 'release0', 'release3']);
  });

  it('les doigts posés sont relâchés quand la fenêtre perd le focus, et destroy coupe tout', () => {
    const { win, input, log } = setup();
    const z = zone();
    input.bindTouch(z as unknown as HTMLElement);
    input.enabled = true;
    pointer(z, 'pointerdown', 7, 150);
    win.dispatchEvent(new Event('blur'));
    expect(log).toEqual(['press1', 'release1']);
    input.destroy();
    key(win, 'keydown', 'KeyD');
    expect(log).toHaveLength(2);
  });
});
