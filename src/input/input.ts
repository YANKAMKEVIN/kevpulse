import type { Lane } from '../chart/types';
import { Emitter } from '../core/emitter';

export interface InputEvents extends Record<string, unknown> {
  press: { lane: Lane; perf: number };
  release: { lane: Lane; perf: number };
  fever: { perf: number };
  pause: Record<string, never>;
  /** Navigation de menu (clavier ou manette). */
  nav: { dir: 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' };
}

export const LANE_KEYS: Record<string, Lane> = {
  KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3,
  ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3,
};
export const KEY_LABELS = ['D', 'F', 'J', 'K'] as const;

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
      else this.emit('nav', { dir: 'ok' });
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.enabled) this.emit('pause', {});
      else this.emit('nav', { dir: 'back' });
      return;
    }
    if (!this.enabled) {
      const map: Record<string, InputEvents['nav']['dir']> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok' };
      const dir = map[e.code];
      if (dir) this.emit('nav', { dir });
    }
  };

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

  /** Interroge les manettes (à appeler à chaque image). Croix + boutons de façade = couloirs, gâchettes = fièvre. */
  pollGamepads(): void {
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
    const pad = pads.find((p) => p) ?? null;
    if (!pad) return;
    const now = performance.now();
    // indices du mappage standard
    const laneButtons: Array<[number, Lane]> = [[14, 0], [13, 1], [12, 2], [15, 3], [2, 0], [0, 1], [3, 2], [1, 3]];
    laneButtons.forEach(([bi, lane], k) => {
      const down = pad.buttons[bi]?.pressed ?? false;
      const was = this.padPrev[k] ?? false;
      if (down !== was) {
        if (this.enabled) this.emit(down ? 'press' : 'release', { lane, perf: now });
        else if (down) this.emit('nav', { dir: (['left', 'down', 'up', 'right', 'back', 'ok', 'up', 'back'] as const)[k] as InputEvents['nav']['dir'] });
      }
      this.padPrev[k] = down;
    });
    const trig = [4, 5, 6, 7, 9].map((i) => pad.buttons[i]?.pressed ?? false);
    trig.forEach((down, k) => {
      const was = this.padPrev[10 + k] ?? false;
      if (down && !was) {
        if (k === 4) this.emit(this.enabled ? 'pause' : 'nav', this.enabled ? {} : { dir: 'ok' } as never);
        else if (this.enabled) this.emit('fever', { perf: now });
      }
      this.padPrev[10 + k] = down;
    });
  }

  destroy(): void {
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.releaseAll);
    this.clear();
  }
}
