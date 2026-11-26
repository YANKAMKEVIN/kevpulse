import type { Assets } from './assets';
import { PALETTE, FONT_DISPLAY, FONT_UI } from './palette';
import { BALANCE } from '../fight/balance';
import { HW } from './highway';
import { W, type FightView } from './view';

/** Barre de vie biseautée, avec traîne blanche des dégâts récents. */
function healthBar(g: CanvasRenderingContext2D, x: number, y: number, w: number, k: number, trail: number, color: string, mirror: boolean): void {
  const h = 26;
  const skew = 14;
  const path = (len: number) => {
    g.beginPath();
    if (!mirror) {
      g.moveTo(x, y); g.lineTo(x + len, y); g.lineTo(x + len - skew, y + h); g.lineTo(x - skew, y + h);
    } else {
      g.moveTo(x + w, y); g.lineTo(x + w - len, y); g.lineTo(x + w - len + skew, y + h); g.lineTo(x + w + skew, y + h);
    }
    g.closePath();
  };
  g.fillStyle = 'rgba(10,6,28,0.82)';
  path(w); g.fill();
  g.fillStyle = 'rgba(255,247,236,0.85)';
  path(w * trail); g.fill();
  const grad = g.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.25, color);
  grad.addColorStop(1, color);
  g.fillStyle = grad;
  path(w * k); g.fill();
  g.strokeStyle = PALETTE.ink;
  g.lineWidth = 3;
  path(w); g.stroke();
}

function portrait(g: CanvasRenderingContext2D, assets: Assets, id: string, x: number, y: number, r: number, color: string, mirror: boolean): void {
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = PALETTE.ink;
  g.fill();
  g.clip();
  const img = assets.scaledTo(id, r * 4);
  if (img) {
    const s = (r * 2.3) / img.height;
    const w = img.width * s;
    g.translate(x, y);
    if (mirror) g.scale(-1, 1);
    g.drawImage(img, -w / 2, -r * 0.95, w, img.height * s);
  }
  g.restore();
  g.lineWidth = 4;
  g.strokeStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.stroke();
}

export interface HudMemory {
  playerTrail: number;
  bossTrail: number;
  shownScore: number;
}

export function drawHud(g: CanvasRenderingContext2D, v: FightView, assets: Assets, mem: HudMemory): void {
  const f = v.fight;
  const pk = f.playerHp / BALANCE.playerMaxHp;
  const bk = f.bossHp / f.bossMaxHp;
  mem.playerTrail = Math.max(pk, mem.playerTrail - v.dt * 0.35);
  mem.bossTrail = Math.max(bk, mem.bossTrail - v.dt * 0.35);
  mem.shownScore += (f.score - mem.shownScore) * Math.min(1, v.dt * 10);

  g.save();
  // Kaïa (gauche)
  portrait(g, assets, v.hero.portrait, 62, 58, 40, PALETTE.turquoise, false);
  healthBar(g, 118, 34, 380, pk, mem.playerTrail, f.playerHp < 30 ? PALETTE.danger : PALETTE.turquoise, false);
  g.font = `22px ${FONT_DISPLAY}`;
  g.textBaseline = 'top';
  g.textAlign = 'left';
  g.fillStyle = PALETTE.white;
  g.fillText(v.hero.name.toUpperCase(), 112, 66);

  // boss (droite)
  portrait(g, assets, v.boss.portrait, W - 62, 58, 40, v.boss.color, false);
  healthBar(g, W - 118 - 380, 34, 380, bk, mem.bossTrail, f.phase === 3 ? PALETTE.danger : PALETTE.magenta, true);
  g.textAlign = 'right';
  g.fillText(v.boss.name.toUpperCase(), W - 112, 66);
  g.font = `600 16px ${FONT_UI}`;
  g.fillStyle = 'rgba(255,247,236,0.7)';
  g.fillText(v.boss.title, W - 112, 92);

  // score
  g.textAlign = 'center';
  g.font = `28px ${FONT_DISPLAY}`;
  g.fillStyle = PALETTE.white;
  g.fillText(Math.round(mem.shownScore).toLocaleString('fr-FR'), W / 2, 22);

  // combo
  if (f.combo >= 5) {
    const beat = v.tempo.beatAt(v.t);
    const pop = v.reducedMotion ? 0 : Math.pow(1 - (beat - Math.floor(beat)), 4) * 0.08;
    g.save();
    g.translate(W / 2, 92);
    g.scale(1 + pop, 1 + pop);
    g.font = `italic 54px ${FONT_DISPLAY}`;
    g.lineWidth = 8;
    g.strokeStyle = PALETTE.ink;
    g.strokeText(String(f.combo), 0, 0);
    const cg = g.createLinearGradient(0, 0, 0, 56);
    cg.addColorStop(0, '#fff');
    cg.addColorStop(1, f.combo >= 50 ? PALETTE.gold : PALETTE.turquoise);
    g.fillStyle = cg;
    g.fillText(String(f.combo), 0, 0);
    g.font = `700 15px ${FONT_UI}`;
    g.fillStyle = PALETTE.white;
    g.fillText('COMBO', 0, 58);
    g.restore();
  }

  drawFeverGauge(g, v);
  g.restore();
}

function drawFeverGauge(g: CanvasRenderingContext2D, v: FightView): void {
  const f = v.fight;
  const x = HW.cx - 2 * HW.laneW - 46;
  const y0 = 300;
  const y1 = 600;
  const active = f.feverActiveAt(v.t);
  const k = active ? Math.max(0, (f.feverUntil - v.t) / ((f.feverUntil - v.feverReadyAt) || 1)) : f.fever;
  g.fillStyle = 'rgba(10,6,28,0.8)';
  g.fillRect(x - 9, y0, 18, y1 - y0);
  const grad = g.createLinearGradient(0, y1, 0, y0);
  grad.addColorStop(0, PALETTE.magenta);
  grad.addColorStop(0.5, PALETTE.gold);
  grad.addColorStop(1, PALETTE.turquoise);
  g.fillStyle = grad;
  const hgt = (y1 - y0) * Math.min(1, k);
  g.fillRect(x - 7, y1 - hgt, 14, hgt);
  g.strokeStyle = f.fever >= 1 || active ? PALETTE.gold : 'rgba(255,247,236,0.4)';
  g.lineWidth = 2;
  g.strokeRect(x - 9, y0, 18, y1 - y0);
  g.save();
  g.translate(x, y0 - 14);
  g.font = `700 14px ${FONT_UI}`;
  g.textAlign = 'center';
  g.fillStyle = PALETTE.white;
  g.fillText('FIÈVRE', 0, 0);
  g.restore();
  if (f.fever >= 1 && !active) {
    const blink = 0.6 + 0.4 * Math.sin(v.t * 10);
    g.save();
    g.globalAlpha = blink;
    g.font = `italic 24px ${FONT_DISPLAY}`;
    g.textAlign = 'center';
    g.lineWidth = 6;
    g.strokeStyle = PALETTE.ink;
    const label = v.touch ? 'FIÈVRE PRÊTE !' : 'FIÈVRE PRÊTE · ESPACE';
    g.strokeText(label, HW.cx, 168);
    g.fillStyle = PALETTE.gold;
    g.fillText(label, HW.cx, 168);
    g.restore();
  }
}

/** Grand bandeau (phase, fièvre, K.-O.) qui traverse l'écran en diagonale. */
export function drawBanner(g: CanvasRenderingContext2D, v: FightView): void {
  const b = v.banner;
  if (!b) return;
  const age = v.t - b.born;
  if (age < 0 || age > 1.6) return;
  const inK = Math.min(1, age / 0.18);
  const outK = age > 1.3 ? (age - 1.3) / 0.3 : 0;
  g.save();
  g.translate(W / 2 + (1 - inK) * -W + outK * W, 330);
  g.rotate(-0.06);
  g.fillStyle = 'rgba(10,6,28,0.88)';
  g.fillRect(-W, -54, W * 2, 108);
  g.fillStyle = b.color;
  g.fillRect(-W, -54, W * 2, 6);
  g.fillRect(-W, 48, W * 2, 6);
  g.font = `italic 72px ${FONT_DISPLAY}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = b.color;
  g.fillText(b.text, 0, b.sub ? -10 : 2);
  if (b.sub) {
    g.font = `700 20px ${FONT_UI}`;
    g.fillStyle = PALETTE.white;
    g.fillText(b.sub, 0, 34);
  }
  g.restore();
}

export function drawHint(g: CanvasRenderingContext2D, v: FightView): void {
  if (!v.hint) return;
  g.save();
  g.font = `700 22px ${FONT_UI}`;
  const w = g.measureText(v.hint).width + 48;
  const x = W / 2 - w / 2;
  g.fillStyle = 'rgba(255,201,74,0.95)';
  const y = 650;
  g.beginPath();
  g.moveTo(x + 12, y); g.lineTo(x + w, y); g.lineTo(x + w - 12, y + 40); g.lineTo(x, y + 40);
  g.closePath();
  g.fill();
  g.fillStyle = PALETTE.ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(v.hint, W / 2, y + 21);
  g.restore();
}

/** Décompte calé sur les trois temps qui précèdent la première note. */
export function drawCountdown(g: CanvasRenderingContext2D, v: FightView, firstBeatTime: number): void {
  const beatLen = 60 / v.tempo.bpmAt(0);
  const before = firstBeatTime - v.t;
  if (before < -beatLen || before > beatLen * 3) return;
  const n = Math.ceil(before / beatLen);
  const label = n >= 1 ? String(n) : 'PULSE !';
  const local = 1 - (before / beatLen - Math.floor(before / beatLen));
  g.save();
  g.translate(W / 2, 380);
  const s = 1.3 - 0.3 * Math.min(1, local * 3);
  g.scale(s, s);
  g.globalAlpha = Math.min(1, (1 - local) * 2.5);
  g.font = `italic 110px ${FONT_DISPLAY}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 12;
  g.strokeStyle = PALETTE.ink;
  g.strokeText(label, 0, 0);
  g.fillStyle = n < 1 ? PALETTE.gold : PALETTE.white;
  g.fillText(label, 0, 0);
  g.restore();
}
