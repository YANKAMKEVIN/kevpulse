import type { Lane } from '../chart/types';
import { Emitter } from '../core/emitter';

export interface InputEvents extends Record<string, unknown> {
  press: { lane: Lane; perf: number };
  release: { lane: Lane; perf: number };
  fever: { perf: number };
  pause: Record<string, never>;
  /**
   * Navigation de menu (clavier ou manette). `native` : le navigateur active déjà lui-même le bouton
   * qui a le focus (touche Entrée) ; sinon (Espace, manette), c'est au jeu de le faire.
   */
  nav: { dir: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back'; native?: boolean };
}

export const LANE_KEYS: Record<string, Lane> = {
  KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3,
  ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3,
};
export const KEY_LABELS = ['D', 'F', 'J', 'K'] as const;

type NavDir = InputEvents['nav']['dir'];
const MENU_KEYS: Record<string, NavDir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok' };
/** Boutons de la manette (mappage standard) : croix et façade = couloirs pendant le combat. */
const PAD_LANES: ReadonlyArray<readonly [number, Lane]> = [[14, 0], [13, 1], [12, 2], [15, 3], [2, 0], [0, 1], [3, 2], [1, 3]];
/** Les mêmes boutons dans les menus : croix = déplacement, A = valider, B et X = retour, Y = haut. */
const PAD_NAV: readonly NavDir[] = ['left', 'down', 'up', 'right', 'back', 'ok', 'up', 'back'];
/** Gâchettes et Start (indice 9). */
const PAD_TRIGGERS = [4, 5, 6, 7, 9] as const;
const NAV_EVENTS: Record<NavDir, InputEvents['nav']> = {
  up: { dir: 'up' }, down: { dir: 'down' }, left: { dir: 'left' }, right: { dir: 'right' }, ok: { dir: 'ok' }, back: { dir: 'back' },
};
const NO_PAYLOAD: Record<string, never> = {};

/** Un curseur (input range) garde les flèches gauche/droite pour changer sa valeur. */
function isSlider(t: EventTarget | null): boolean {
  return !!t && (t as HTMLInputElement).tagName === 'INPUT' && (t as HTMLInputElement).type === 'range';
}

/** Clavier, tactile et manette unifiés en appuis de couloirs horodatés. */
export class Input extends Emitter<InputEvents> {
  private readonly held = new Set<string>();
  private readonly pointers = new Map<number, Lane>();
  private readonly padPrev: boolean[] = [];
  private touchZone: HTMLElement | null = null;
  enabled = false;

  constructor(private readonly target: Window = window) {
    super();
    target.addEventListener('keydown', this.onKeyDown, { passive: false });
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.releaseAll);
  }

  /** Zone tactile : l'écran est découpé en 4 bandes verticales (pouce gauche : 0-1, pouce droit : 2-3). */
  bindTouch(zone: HTMLElement): void {
    this.touchZone = zone;
    zone.addEventListener('pointerdown', this.onPointerDown, { passive: false });
    zone.addEventListener('pointerup', this.onPointerUp);
    zone.addEventListener('pointercancel', this.onPointerUp);
    zone.addEventListener('pointerleave', this.onPointerUp);
  }

  private laneFromX(x: number): Lane {
    const r = (this.touchZone as HTMLElement).getBoundingClientRect();
    return Math.max(0, Math.min(3, Math.floor(((x - r.left) / r.width) * 4))) as Lane;
  }

  private readonly onPointerDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    const lane = this.laneFromX(e.clientX);
    this.pointers.set(e.pointerId, lane);
    this.emit('press', { lane, perf: e.timeStamp || performance.now() });
  };

  private readonly onPointerUp = (e: PointerEvent): void => {
    const lane = this.pointers.get(e.pointerId);
    if (lane === undefined) return;
    this.pointers.delete(e.pointerId);
    this.emit('release', { lane, perf: e.timeStamp || performance.now() });
  };

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) {
      if (LANE_KEYS[e.code] !== undefined || e.code === 'Space') e.preventDefault();
      return;
    }
    const lane = LANE_KEYS[e.code];
    if (this.enabled && lane !== undefined) {
      e.preventDefault();
      this.held.add(e.code);
      this.emit('press', { lane, perf: e.timeStamp || performance.now() });
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (this.enabled) this.emit('fever', { perf: e.timeStamp });
      else this.emit('nav', NAV_EVENTS.ok);
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') return this.escape();
    if (this.enabled) return;
    const dir = MENU_KEYS[e.code];
    if (!dir) return;
    if ((dir === 'left' || dir === 'right') && isSlider(e.target)) return;
    // haut/bas déplacent le focus : ni défilement de la page ni changement de valeur d'un curseur
    if (dir === 'up' || dir === 'down') e.preventDefault();
    this.emit('nav', dir === 'ok' ? { dir, native: true } : NAV_EVENTS[dir]);
  };

  /** Échap (et bouton retour de l'appli) : pause en combat, « Retour » dans les menus. */
  escape(): void {
    if (this.enabled) this.emit('pause', NO_PAYLOAD);
    else this.emit('nav', NAV_EVENTS.back);
  }

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    const lane = LANE_KEYS[e.code];
    if (lane === undefined || !this.held.delete(e.code)) return;
    this.emit('release', { lane, perf: e.timeStamp || performance.now() });
  };

  private readonly releaseAll = (): void => {
    const now = performance.now();
    for (const code of this.held) {
      const lane = LANE_KEYS[code];
      if (lane !== undefined) this.emit('release', { lane, perf: now });
    }
    this.held.clear();
    for (const lane of this.pointers.values()) this.emit('release', { lane, perf: now });
    this.pointers.clear();
  };

  /**
   * Interroge les manettes (à appeler à chaque image, sans allocation). Croix + boutons de façade =
   * couloirs, gâchettes = fièvre, Start = pause ; dans les menus, mêmes boutons = navigation.
   */
  pollGamepads(): void {
    if (typeof navigator.getGamepads !== 'function') return;
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length && !pad; i++) pad = pads[i] ?? null;
    if (!pad) return;
    const now = performance.now();
    for (let k = 0; k < PAD_LANES.length; k++) {
      const [bi, lane] = PAD_LANES[k] as readonly [number, Lane];
      const down = pad.buttons[bi]?.pressed ?? false;
      const was = this.padPrev[k] ?? false;
      if (down !== was) {
        if (this.enabled) this.emit(down ? 'press' : 'release', { lane, perf: now });
        else if (down) this.emit('nav', NAV_EVENTS[PAD_NAV[k] as NavDir]);
      }
      this.padPrev[k] = down;
    }
    for (let k = 0; k < PAD_TRIGGERS.length; k++) {
      const down = pad.buttons[PAD_TRIGGERS[k] as number]?.pressed ?? false;
      const was = this.padPrev[10 + k] ?? false;
      if (down && !was) {
        if (k === PAD_TRIGGERS.length - 1) {
          if (this.enabled) this.emit('pause', NO_PAYLOAD);
          else this.emit('nav', NAV_EVENTS.ok);
        } else if (this.enabled) this.emit('fever', { perf: now });
      }
      this.padPrev[10 + k] = down;
    }
  }

  /** Au moins une manette branchée ? */
  static hasGamepad(): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return false;
    for (const p of navigator.getGamepads()) if (p) return true;
    return false;
  }

  destroy(): void {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.releaseAll);
    this.clear();
  }
}
