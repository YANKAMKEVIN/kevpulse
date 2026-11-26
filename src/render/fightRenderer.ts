import type { Assets } from './assets';
import { drawBackdrop, drawFighters, drawVignette } from './stage';
import { drawHighway, drawJudgePopup, NoteSprites, HW, laneX } from './highway';
import { drawBanner, drawCountdown, drawHint, drawHud, type HudMemory } from './hud';
import { Particles } from './particles';
import { PALETTE } from './palette';
import { W, H, type FightView } from './view';

/** Assemble toutes les couches du combat sur un canvas 1280×720 logique. */
export class FightRenderer {
  readonly particles = new Particles();
  private sprites: NoteSprites;
  private readonly hudMem: HudMemory = { playerTrail: 1, bossTrail: 1, shownScore: 0 };
  private dpr = 1;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly assets: Assets, highContrast: boolean) {
    this.sprites = new NoteSprites(highContrast);
  }

  setHighContrast(on: boolean): void {
    this.sprites = new NoteSprites(on);
  }

  /** Adapte la résolution interne à l'écran (densité plafonnée pour les mobiles). */
  resize(cssW: number, cssH: number, devicePixelRatio: number): void {
    const mobile = Math.min(cssW, cssH) < 600;
    this.dpr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2);
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);
    this.canvas.style.width = `${cssW}px`;
    this.canvas.style.height = `${cssH}px`;
  }

  /** Effets d'impact au niveau d'un couloir. */
  burstAtLane(lane: number, color: string, strong: boolean): void {
    const x = laneX(lane, 1);
    this.particles.burst(x, HW.hit, strong ? 18 : 10, strong ? 520 : 360, color, 'spark');
    if (strong) this.particles.spawn(x, HW.hit, 0, 0, 0.35, 2, color, 'ring');
  }

  burstAt(x: number, y: number, n: number, color: string, kind: 'spark' | 'note' | 'dot' = 'spark'): void {
    this.particles.burst(x, y, n, kind === 'note' ? 220 : 480, color, kind);
  }

  render(v: FightView, firstBeatTime: number): void {
    const g = this.canvas.getContext('2d');
    if (!g) return;
    const cw = this.canvas.width;
    const ch = this.canvas.height;
    const scale = Math.min(cw / W, ch / H);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = PALETTE.ink;
    g.fillRect(0, 0, cw, ch);
    // mise à l'échelle « contain » : tout le combat reste visible, bandes sombres sinon
    const ox = (cw - W * scale) / 2;
    const oy = (ch - H * scale) / 2;
    let sx = 0;
    let sy = 0;
    if (v.shake > 0 && !v.reducedMotion) {
      sx = (Math.random() - 0.5) * v.shake * 18;
      sy = (Math.random() - 0.5) * v.shake * 18;
    }
    g.setTransform(scale, 0, 0, scale, ox + sx * scale, oy + sy * scale);
    this.particles.update(v.dt);
    drawBackdrop(g, v, this.assets);
    drawFighters(g, v, this.assets);
    drawHighway(g, v, this.sprites);
    this.particles.draw(g);
    drawJudgePopup(g, v);
    drawVignette(g, v);
    drawHud(g, v, this.assets, this.hudMem);
    drawHint(g, v);
    drawBanner(g, v);
    drawCountdown(g, v, firstBeatTime);
  }

  /** Marge visible en unités logiques (pour placer l'interface DOM tactile). */
  get pixelRatio(): number {
    return this.dpr;
  }
}
