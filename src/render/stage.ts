import type { Assets } from './assets';
import { rgba } from './rgba';
import { cachedGradient } from './gradients';
import { PALETTE, FONTS } from './palette';
import { W, H, type FightView, type HeroPose } from './view';

type Rgb = readonly [number, number, number];
const BEAM_GOLD: Rgb = [255, 201, 74];
const BEAM_MAGENTA: Rgb = [255, 61, 139];
const BEAM_TURQUOISE: Rgb = [42, 245, 210];

// ---- Dégradés construits une fois (voir gradients.ts) : l'intensité passe par globalAlpha.
const makeFallback = (g: CanvasRenderingContext2D): CanvasGradient => {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, PALETTE.night);
  grad.addColorStop(1, PALETTE.ink);
  return grad;
};
const makeShade = (g: CanvasRenderingContext2D): CanvasGradient => {
  const shade = g.createLinearGradient(0, 0, 0, H);
  shade.addColorStop(0, 'rgba(10,6,28,0.55)');
  shade.addColorStop(0.45, 'rgba(10,6,28,0.25)');
  shade.addColorStop(1, 'rgba(10,6,28,0.7)');
  return shade;
};
/** Faisceau vertical en coordonnées locales, incliné ensuite par une transformation. */
const beamFactory = (c: Rgb) => (g: CanvasRenderingContext2D): CanvasGradient => {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, rgba(c[0], c[1], c[2], 1));
  grad.addColorStop(1, rgba(c[0], c[1], c[2], 0));
  return grad;
};
const BEAM_FACTORIES = { gold: beamFactory(BEAM_GOLD), magenta: beamFactory(BEAM_MAGENTA), turquoise: beamFactory(BEAM_TURQUOISE) } as const;
const makeFever = (g: CanvasRenderingContext2D): CanvasGradient => {
  const fg = g.createRadialGradient(W / 2, H / 2, 100, W / 2, H / 2, W * 0.7);
  fg.addColorStop(0, 'rgba(255,201,74,0)');
  fg.addColorStop(1, 'rgba(255,61,139,1)');
  return fg;
};
const makeVignette = (g: CanvasRenderingContext2D): CanvasGradient => {
  const grad = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.72);
  grad.addColorStop(0, 'rgba(255,40,60,0)');
  grad.addColorStop(1, 'rgba(255,40,60,1)');
  return grad;
};
/** Halo d'un personnage : une couleur d'aura et une hauteur de sprite (n) par dégradé. */
const auraFactories = new Map<string, (g: CanvasRenderingContext2D, h: number) => CanvasGradient>();
function auraFactory(aura: string): (g: CanvasRenderingContext2D, h: number) => CanvasGradient {
  let f = auraFactories.get(aura);
  if (!f) {
    f = (g, h) => {
      const ag = g.createRadialGradient(0, -h * 0.5, 20, 0, -h * 0.5, h * 0.6);
      ag.addColorStop(0, aura);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      return ag;
    };
    auraFactories.set(aura, f);
  }
  return f;
}

const HERO_SPRITES: Record<HeroPose, string> = {
  garde: 'kaia_garde', frappe: 'kaia_frappe', parade: 'kaia_parade', touchee: 'kaia_touchee', victoire: 'kaia_victoire',
};

/** Décor : image de fond qui pulse sur le temps, faisceaux de scène et ambiance de fièvre. */
export function drawBackdrop(g: CanvasRenderingContext2D, v: FightView, assets: Assets): void {
  const beat = v.tempo.beatAt(v.t);
  const pulse = v.reducedMotion ? 0 : Math.pow(1 - (beat - Math.floor(beat)), 4);
  const img = assets.scaledTo(v.background, H * 1.1);
  g.save();
  if (img) {
    const zoom = 1.04 + pulse * 0.012;
    const w = (img.width / img.height) * H * zoom;
    const h = H * zoom;
    g.drawImage(img, (W - w) / 2, (H - h) / 2 - 10, w, h);
  } else {
    g.fillStyle = cachedGradient(g, 'fond', makeFallback);
    g.fillRect(0, 0, W, H);
  }
  // assombrissement pour la lisibilité
  g.fillStyle = cachedGradient(g, 'ombre', makeShade);
  g.fillRect(0, 0, W, H);

  // faisceaux de scène
  g.globalCompositeOperation = 'lighter';
  const fever = v.fight.feverActiveAt(v.t);
  for (let i = 0; i < 4; i++) {
    const sway = v.reducedMotion ? 0 : Math.sin(v.t * 0.7 + i * 1.7) * 160;
    const x0 = 160 + i * 320;
    const c = fever ? (i % 2 ? 'gold' : 'magenta') : i % 2 ? 'turquoise' : 'magenta';
    // Faisceau dessiné à la verticale puis incliné (cisaillement) : le dégradé reste en cache.
    g.save();
    g.transform(1, 0, sway / H, 1, x0, 0);
    g.globalAlpha = 0.16 + pulse * 0.1;
    g.fillStyle = cachedGradient(g, c, BEAM_FACTORIES[c]);
    g.beginPath();
    g.moveTo(-10, -10);
    g.lineTo(10, -10);
    g.lineTo(130, H);
    g.lineTo(-130, H);
    g.closePath();
    g.fill();
    g.restore();
  }
  if (fever) {
    g.globalAlpha = 0.18 + pulse * 0.12;
    g.fillStyle = cachedGradient(g, 'fievre', makeFever);
    g.fillRect(0, 0, W, H);
    g.globalAlpha = 1;
  }
  g.restore();
}

/** Dessine une silhouette de repli si l'illustration manque. */
function placeholder(g: CanvasRenderingContext2D, x: number, footY: number, h: number, color: string, label: string): void {
  g.save();
  g.fillStyle = 'rgba(10,6,28,0.85)';
  g.strokeStyle = color;
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(x, footY - h * 0.82, h * 0.11, h * 0.12, 0, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(x - h * 0.2, footY);
  g.lineTo(x - h * 0.16, footY - h * 0.66);
  g.lineTo(x + h * 0.16, footY - h * 0.66);
  g.lineTo(x + h * 0.2, footY);
  g.closePath();
  g.fill();
  g.stroke();
  g.font = FONTS.D_28;
  g.textAlign = 'center';
  g.fillStyle = color;
  g.fillText(label, x, footY - h * 0.35);
  g.restore();
}

/** Largeur maximale d'un boss à l'écran (px logiques). */
const BOSS_MAX_W = 600;

function drawSprite(g: CanvasRenderingContext2D, assets: Assets, id: string, x: number, footY: number, h: number, flipX: boolean, flash: number, aura: string | null, auraK: number): boolean {
  const img = assets.scaledTo(id, h * 1.5);
  if (!img) return false;
  const w = (img.width / img.height) * h;
  g.save();
  g.translate(x, footY);
  if (flipX) g.scale(-1, 1);
  // ombre au sol
  g.fillStyle = 'rgba(0,0,0,0.45)';
  g.beginPath();
  g.ellipse(0, 0, w * 0.38, 16, 0, 0, Math.PI * 2);
  g.fill();
  if (aura && auraK > 0) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = auraK;
    g.fillStyle = cachedGradient(g, aura, auraFactory(aura), h);
    g.fillRect(-h * 0.6, -h * 1.1, h * 1.2, h * 1.2);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }
  g.drawImage(img, -w / 2, -h, w, h);
  if (flash > 0) {
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = flash * 0.75;
    g.drawImage(img, -w / 2, -h, w, h);
  }
  g.restore();
  return true;
}

export function drawFighters(g: CanvasRenderingContext2D, v: FightView, assets: Assets): void {
  const beat = v.tempo.beatAt(v.t);
  const frac = beat - Math.floor(beat);
  const bob = v.reducedMotion ? 0 : Math.pow(1 - frac, 3) * 8;
  const fight = v.fight;

  // ---- boss
  const koAge = v.koAt > 0 ? v.t - v.koAt : -1;
  // Les poses très larges (Pizzicato en fente) sont bornées en largeur et recalées vers la droite.
  const baseH = v.boss.id === 'metronome' ? 500 : v.boss.id === 'bobine' ? 380 : 450;
  const src = assets.get(v.boss.sprite);
  const aspect = src ? src.naturalWidth / src.naturalHeight : 0.8;
  const bossH = Math.min(baseH, BOSS_MAX_W / aspect);
  let bx = Math.min(1060, W - 14 - (bossH * aspect) / 2);
  let byFoot = 690 + bob * 0.5;
  const hitAge = v.t - v.bossHitAt;
  const recoil = hitAge >= 0 && hitAge < 0.25 ? (1 - hitAge / 0.25) * 26 : 0;
  bx += recoil;
  let incoming = 0;
  for (const s of fight.notes) {
    if (s.note.time - v.t > 0.5) break;
    if (s.result === null && s.note.kind === 'guard' && s.note.time >= v.t - 0.05) incoming = Math.max(incoming, 1 - (s.note.time - v.t) / 0.5);
  }
  bx -= incoming * 34; // il s'élance vers Kaïa
  g.save();
  if (koAge >= 0) {
    const k = Math.min(1, koAge / 1.2);
    g.globalAlpha = 1 - k * 0.85;
    byFoot += k * 40;
    g.translate(bx, byFoot);
    g.rotate(k * 0.25);
    g.translate(-bx, -byFoot);
  }
  const rage = fight.phase === 3 ? 0.35 + 0.25 * Math.sin(v.t * 8) : fight.phase === 2 ? 0.18 : 0;
  const aura = incoming > 0 ? `rgba(255,61,139,0.9)` : rage > 0 ? 'rgba(255,75,75,0.7)' : null;
  const flash = hitAge >= 0 && hitAge < 0.12 ? 1 - hitAge / 0.12 : 0;
  if (!drawSprite(g, assets, v.boss.sprite, bx, byFoot, bossH, false, flash, aura, Math.max(incoming * 0.8, rage))) {
    placeholder(g, bx, byFoot, bossH, v.boss.color, v.boss.name);
  }
  g.restore();

  // ---- Kaïa
  const poseAge = v.t - v.heroPoseAt;
  let pose: HeroPose = v.heroPose;
  if (pose !== 'victoire' && poseAge > (pose === 'touchee' ? 0.32 : 0.2)) pose = 'garde';
  let hx = 230;
  if (pose === 'frappe') hx += Math.max(0, 1 - poseAge / 0.2) * 60;
  if (pose === 'touchee') hx -= Math.max(0, 1 - poseAge / 0.32) * 30;
  const hy = 690 + (pose === 'garde' ? bob : 0);
  const heroFlash = v.t - v.playerHitAt < 0.15 ? 1 - (v.t - v.playerHitAt) / 0.15 : 0;
  const fever = fight.feverActiveAt(v.t);
  if (!drawSprite(g, assets, HERO_SPRITES[pose], hx, hy, 420, false, heroFlash, fever ? 'rgba(255,201,74,0.8)' : null, fever ? 0.55 + 0.2 * Math.pow(1 - frac, 2) : 0)) {
    if (!drawSprite(g, assets, HERO_SPRITES.garde, hx, hy, 420, false, heroFlash, null, 0)) placeholder(g, hx, hy, 420, PALETTE.turquoise, 'Kaïa');
  }

  // bouclier de parade
  const pAge = v.t - v.parryAt;
  if (pAge >= 0 && pAge < 0.25) {
    const k = 1 - pAge / 0.25;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = rgba(42, 245, 210, k);
    g.lineWidth = 10 * k;
    g.beginPath();
    g.arc(hx + 60, hy - 230, 120 + 40 * (1 - k), -0.9, 0.9);
    g.stroke();
    g.restore();
  }
}

/** Effet de vignette rouge quand Kaïa encaisse, et bords dorés en fièvre. */
export function drawVignette(g: CanvasRenderingContext2D, v: FightView): void {
  const hurt = v.t - v.playerHitAt < 0.4 ? 1 - (v.t - v.playerHitAt) / 0.4 : 0;
  const low = v.fight.playerHp < 30 ? 0.25 + 0.15 * Math.sin(v.t * 6) : 0;
  const k = Math.max(hurt * 0.6, low);
  if (k <= 0) return;
  g.save();
  g.globalAlpha = Math.min(1, k);
  g.fillStyle = cachedGradient(g, 'vignette', makeVignette);
  g.fillRect(0, 0, W, H);
  g.restore();
}
