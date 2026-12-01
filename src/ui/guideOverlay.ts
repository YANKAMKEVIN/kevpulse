import { h } from './dom';
import { HAND_PATH } from '../fight/guide';

const KEYS = ['D', 'F', 'J', 'K'] as const;

/**
 * Main fantôme du premier geste (couche DOM du combat). Elle ne prend aucun toucher
 * (`pointer-events: none`) : toucher « à travers » la main frappe le couloir désigné.
 * Le couloir visé s'éclaire, les autres s'assombrissent (par `filter`, jamais par `opacity`).
 * Mise à jour sans allocation : le DOM n'est touché que quand le couloir ou le moment change.
 */
export class GuideOverlay {
  readonly root: HTMLElement;
  private readonly hand: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly bands: HTMLElement[];
  private lane = -2;
  private now = false;
  private finished = false;

  constructor(private readonly circles: readonly HTMLElement[], private readonly touch: boolean) {
    this.bands = [0, 1, 2, 3].map((i) => h('div', { class: 'bande', style: `left:${i * 25}%` }));
    const svgHand = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgHand.setAttribute('viewBox', '0 0 64 64');
    svgHand.setAttribute('aria-hidden', 'true');
    svgHand.innerHTML = `<path d="${HAND_PATH}"/>`;
    this.tip = h('div', { class: 'bulle', role: 'status' });
    this.hand = h('div', { class: 'main-fantome', 'data-testid': 'main-guide' }, svgHand);
    this.root = h('div', { class: 'guide-premier', 'aria-hidden': 'false' }, ...this.bands, this.hand, this.tip);
    this.root.hidden = true;
  }

  /** Appelé à chaque image : lane = couloir à désigner (-1 : rien), now = la note arrive sur la ligne. */
  update(lane: number, now: boolean): void {
    if (this.finished) return;
    if (lane !== this.lane) {
      this.lane = lane;
      this.root.hidden = lane < 0;
      for (let i = 0; i < 4; i++) {
        this.bands[i]?.classList.toggle('vise', i === lane);
        this.circles[i]?.classList.toggle('eteint', lane >= 0 && i !== lane);
        this.circles[i]?.classList.toggle('vise', i === lane);
      }
      if (lane >= 0) {
        const x = `${lane * 25 + 12.5}%`;
        this.hand.style.left = x;
        this.tip.style.left = `${Math.min(80, Math.max(20, lane * 25 + 12.5))}%`;
        this.tip.textContent = this.touch
          ? 'Touche ici quand la note arrive sur la ligne'
          : `Appuie sur ${KEYS[lane]} quand la note arrive sur la ligne`;
      }
    }
    if (now !== this.now) {
      this.now = now;
      this.hand.classList.toggle('maintenant', now);
    }
  }

  /** Premier coup réussi : la main s'efface pour de bon. */
  finish(): void {
    if (this.finished) return;
    this.finished = true;
    for (const c of this.circles) c.classList.remove('eteint', 'vise');
    this.root.classList.add('fini');
    window.setTimeout(() => this.root.remove(), 400);
  }

  get active(): boolean {
    return !this.finished;
  }
}
