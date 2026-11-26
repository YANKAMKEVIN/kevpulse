import type { ChartNote, Lane } from '../chart/types';
import { PALETTE, FONT_DISPLAY, FONT_UI } from './palette';
import type { FightView } from './view';
import { KEY_LABELS } from '../input/input';

export const HW = { cx: 640, top: 104, hit: 598, laneW: 104, topScale: 0.42 } as const;

/** Projection pseudo-3D : progression p (0 = apparition, 1 = ligne de frappe). */
export function project(p: number): { y: number; s: number } {
  const e = p * p * 0.35 + p * 0.65;
  return { y: HW.top + (HW.hit - HW.top) * e, s: HW.topScale + (1 - HW.topScale) * p };
}

export const laneX = (lane: number, s: number): number => HW.cx + (lane - 1.5) * HW.laneW * s;

type NoteSprite = HTMLCanvasElement;

function makeSprite(draw: (g: CanvasRenderingContext2D) => void): NoteSprite {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 72;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.translate(64, 36);
  draw(g);
  return c;
}

function capsule(g: CanvasRenderingContext2D, w: number, h: number): void {
  const r = h / 2;
  g.beginPath();
  g.moveTo(-w / 2 + r, -r);
  g.lineTo(w / 2 - r, -r);
  g.arc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2);
  g.lineTo(-w / 2 + r, r);
  g.arc(-w / 2 + r, 0, r, Math.PI / 2, (Math.PI * 3) / 2);
  g.closePath();
}

/** Sprites de notes pré-rendus (lueurs comprises) : aucun flou calculé pendant le jeu. */
export class NoteSprites {
  readonly strike: NoteSprite;
  readonly guard: NoteSprite;
  readonly hold: NoteSprite;
  constructor(highContrast: boolean) {
    const line = highContrast ? '#ffffff' : '#1a0b22';
    this.strike = makeSprite((g) => {
      g.shadowColor = PALETTE.gold;
      g.shadowBlur = 18;
      const grad = g.createLinearGradient(0, -14, 0, 14);
      grad.addColorStop(0, '#fff3c4');
      grad.addColorStop(0.5, PALETTE.gold);
      grad.addColorStop(1, '#e08a1e');
      g.fillStyle = grad;
      capsule(g, 92, 28);
      g.fill();
      g.shadowBlur = 0;
      g.lineWidth = highContrast ? 4 : 3;
      g.strokeStyle = line;
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.fillRect(-28, -3, 56, 4);
    });
    this.hold = makeSprite((g) => {
      g.shadowColor = PALETTE.gold;
      g.shadowBlur = 22;
      g.fillStyle = PALETTE.gold;
      capsule(g, 96, 32);
      g.fill();
      g.shadowBlur = 0;
      g.lineWidth = 3;
      g.strokeStyle = line;
      g.stroke();
      g.fillStyle = line;
      for (const x of [-18, 0, 18]) { g.beginPath(); g.arc(x, 0, 4, 0, Math.PI * 2); g.fill(); }
    });
    this.guard = makeSprite((g) => {
      g.shadowColor = PALETTE.magenta;
      g.shadowBlur = 20;
      const grad = g.createLinearGradient(0, -16, 0, 16);
      grad.addColorStop(0, '#ffd1e3');
      grad.addColorStop(0.45, PALETTE.magenta);
      grad.addColorStop(1, '#a3124f');
      g.fillStyle = grad;
      // bouclier en chevron : forme distincte (lisible sans la couleur)
      g.beginPath();
      g.moveTo(-46, -12); g.lineTo(-30, -16); g.lineTo(0, -6); g.lineTo(30, -16); g.lineTo(46, -12);
      g.lineTo(40, 6); g.lineTo(0, 17); g.lineTo(-40, 6);
      g.closePath();
      g.fill();
      g.shadowBlur = 0;
      g.lineWidth = highContrast ? 4 : 3;
      g.strokeStyle = line;
      g.stroke();
      g.fillStyle = '#fff';
      g.beginPath(); g.moveTo(-4, -4); g.lineTo(4, -4); g.lineTo(2, 6); g.lineTo(-2, 6); g.closePath(); g.fill();
      g.beginPath(); g.arc(0, 10, 2.2, 0, Math.PI * 2); g.fill();
    });
  }
}

export function drawHighway(g: CanvasRenderingContext2D, v: FightView, sprites: NoteSprites): void {
  const { t, scrollTime, fight, tempo } = v;
  const top = project(0);
  const bottomY = HW.hit + 70;
  const halfTop = 2 * HW.laneW * top.s;
  const halfBot = 2 * HW.laneW * 1.08;

  // vitre sombre
  g.save();
  const glass = g.createLinearGradient(0, top.y, 0, bottomY);
  glass.addColorStop(0, 'rgba(20,16,50,0.0)');
  glass.addColorStop(0.25, 'rgba(20,16,50,0.62)');
  glass.addColorStop(1, 'rgba(12,8,30,0.88)');
  g.fillStyle = glass;
  g.beginPath();
  g.moveTo(HW.cx - halfTop, top.y);
  g.lineTo(HW.cx + halfTop, top.y);
  g.lineTo(HW.cx + halfBot, bottomY);
  g.lineTo(HW.cx - halfBot, bottomY);
  g.closePath();
  g.fill();

  // bords néon
  const fever = fight.feverActiveAt(t);
  g.lineWidth = 3;
  const edge = g.createLinearGradient(0, top.y, 0, bottomY);
  edge.addColorStop(0, 'rgba(255,61,139,0)');
  edge.addColorStop(1, fever ? PALETTE.gold : PALETTE.magenta);
  g.strokeStyle = edge;
  g.beginPath(); g.moveTo(HW.cx - halfTop, top.y); g.lineTo(HW.cx - halfBot, bottomY); g.stroke();
  const edge2 = g.createLinearGradient(0, top.y, 0, bottomY);
  edge2.addColorStop(0, 'rgba(42,245,210,0)');
  edge2.addColorStop(1, fever ? PALETTE.gold : PALETTE.turquoise);
  g.strokeStyle = edge2;
  g.beginPath(); g.moveTo(HW.cx + halfTop, top.y); g.lineTo(HW.cx + halfBot, bottomY); g.stroke();

  // séparateurs de couloirs
  g.lineWidth = 1;
  g.strokeStyle = 'rgba(255,255,255,0.08)';
  for (let i = 1; i < 4; i++) {
    g.beginPath();
    g.moveTo(HW.cx + (i - 2) * HW.laneW * top.s, top.y);
    g.lineTo(HW.cx + (i - 2) * HW.laneW * 1.08, bottomY);
    g.stroke();
  }

  // menace : couloir teinté quand une attaque arrive
  for (let i = fightCursor(v); i < fight.notes.length; i++) {
    const s = fight.notes[i];
    if (!s) break;
    if (s.note.time - t > 0.55) break;
    if (s.note.kind !== 'guard' || s.result !== null) continue;
    const k = 1 - (s.note.time - t) / 0.55;
    g.fillStyle = `rgba(255,61,139,${0.12 * k})`;
    const l = s.note.lane;
    g.beginPath();
    g.moveTo(laneX(l - 0.5, top.s), top.y);
    g.lineTo(laneX(l + 0.5, top.s), top.y);
    g.lineTo(laneX(l + 0.5, 1.08), bottomY);
    g.lineTo(laneX(l - 0.5, 1.08), bottomY);
    g.fill();
  }

  // lignes de temps (mesures plus marquées)
  const b0 = Math.ceil(tempo.beatAt(t));
  const b1 = Math.floor(tempo.beatAt(t + scrollTime));
  for (let b = Math.max(0, b0); b <= b1; b++) {
    const bt = tempo.time(Math.floor(b / 4), (b % 4) * 4);
    const p = 1 - (bt - t) / scrollTime;
    if (p < 0 || p > 1) continue;
    const { y, s } = project(p);
    const half = 2 * HW.laneW * s;
    g.strokeStyle = b % 4 === 0 ? `rgba(255,201,74,${0.35 * p})` : `rgba(255,255,255,${0.1 * p})`;
    g.lineWidth = b % 4 === 0 ? 2 : 1;
    g.beginPath(); g.moveTo(HW.cx - half, y); g.lineTo(HW.cx + half, y); g.stroke();
  }
  g.restore();

  drawReceptors(g, v);
  drawNotes(g, v, sprites);
}

/** Premier indice de note encore potentiellement visible. */
function fightCursor(v: FightView): number {
  const notes = v.fight.notes;
  let lo = 0;
  let hi = notes.length;
  const tMin = v.t - 0.6;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const n = notes[mid];
    if (n && (n.note.end ?? n.note.time) < tMin) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(0, lo - 8);
}

function drawReceptors(g: CanvasRenderingContext2D, v: FightView): void {
  const beat = v.tempo.beatAt(v.t);
  const pulse = Math.pow(1 - (beat - Math.floor(beat)), 3);
  g.save();
  // ligne de frappe
  g.strokeStyle = `rgba(255,247,236,${0.55 + 0.35 * pulse})`;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(HW.cx - 2 * HW.laneW, HW.hit);
  g.lineTo(HW.cx + 2 * HW.laneW, HW.hit);
  g.stroke();
  for (let l = 0; l < 4; l++) {
    const x = laneX(l, 1);
    const held = v.laneHeld[l];
    const flash = Math.max(0, 1 - (v.t - v.laneFlash[l]!) / 0.18);
    g.lineWidth = 3;
    g.strokeStyle = held ? PALETTE.white : 'rgba(255,247,236,0.55)';
    g.fillStyle = held ? 'rgba(255,247,236,0.18)' : 'rgba(10,6,24,0.55)';
    roundRect(g, x - 44, HW.hit - 18, 88, 36, 18);
    g.fill();
    g.stroke();
    if (flash > 0) {
      g.globalCompositeOperation = 'lighter';
      g.fillStyle = v.laneFlashColor[l]!;
      g.globalAlpha = flash * 0.9;
      roundRect(g, x - 48 - 10 * flash, HW.hit - 22 - 6 * flash, 96 + 20 * flash, 44 + 12 * flash, 22);
      g.fill();
      // colonne lumineuse
      const col = g.createLinearGradient(0, HW.hit, 0, HW.hit - 260);
      col.addColorStop(0, v.laneFlashColor[l]!);
      col.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = col;
      g.globalAlpha = flash * 0.45;
      g.fillRect(x - 40, HW.hit - 260, 80, 260);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }
    if (v.showKeys && !v.touch) {
      g.font = `600 20px ${FONT_UI}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = held ? PALETTE.ink : 'rgba(255,247,236,0.8)';
      if (held) { g.fillStyle = PALETTE.white; }
      g.fillText(KEY_LABELS[l] as string, x, HW.hit + 1);
    }
  }
  g.restore();
}

function drawNotes(g: CanvasRenderingContext2D, v: FightView, sprites: NoteSprites): void {
  const { t, scrollTime, fight } = v;
  const start = fightCursor(v);
  for (let i = start; i < fight.notes.length; i++) {
    const s = fight.notes[i];
    if (!s) break;
    const n = s.note;
    if (n.time - t > scrollTime) break;
    if (n.kind === 'hold' && n.end !== undefined && !(s.holdDone && !s.holding)) drawHoldTrail(g, v, n, s.holding);
    if (s.result !== null && !(n.kind === 'hold' && s.holding)) continue;
    let p = 1 - (n.time - t) / scrollTime;
    if (s.holding) p = 1;
    const late = p > 1;
    if (late && t - n.time > 0.2) continue;
    const { y, s: sc } = project(Math.min(p, 1.08));
    const x = laneX(n.lane, sc);
    const sprite = n.kind === 'guard' ? sprites.guard : n.kind === 'hold' ? sprites.hold : sprites.strike;
    const w = 128 * sc;
    const h = 72 * sc;
    g.globalAlpha = late ? Math.max(0, 1 - (t - n.time) / 0.2) : Math.min(1, p * 4);
    g.drawImage(sprite, x - w / 2, y - h / 2, w, h);
  }
  g.globalAlpha = 1;
}

function drawHoldTrail(g: CanvasRenderingContext2D, v: FightView, n: ChartNote, holding: boolean): void {
  const end = n.end as number;
  const p0 = holding ? 1 : Math.min(1, 1 - (n.time - v.t) / v.scrollTime);
  const p1 = Math.max(0, 1 - (end - v.t) / v.scrollTime);
  if (p1 >= p0) return;
  const a = project(p0);
  const b = project(Math.max(0, p1));
  const lane = n.lane as Lane;
  g.save();
  const grad = g.createLinearGradient(0, b.y, 0, a.y);
  grad.addColorStop(0, 'rgba(255,201,74,0.15)');
  grad.addColorStop(1, holding ? 'rgba(255,233,160,0.95)' : 'rgba(255,201,74,0.6)');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(laneX(lane, a.s) - 20 * a.s, a.y);
  g.lineTo(laneX(lane, a.s) + 20 * a.s, a.y);
  g.lineTo(laneX(lane, b.s) + 20 * b.s, b.y);
  g.lineTo(laneX(lane, b.s) - 20 * b.s, b.y);
  g.closePath();
  g.fill();
  if (holding) {
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = 'rgba(255,240,190,0.5)';
    g.fillRect(laneX(lane, 1) - 6, b.y, 12, a.y - b.y);
  }
  g.restore();
}

export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}

export function drawJudgePopup(g: CanvasRenderingContext2D, v: FightView): void {
  const p = v.popup;
  if (!p) return;
  const age = v.t - p.born;
  if (age > 0.5 || age < -0.2) return;
  const k = Math.min(1, age / 0.08);
  const scale = 1.35 - 0.35 * k;
  g.save();
  g.translate(HW.cx, HW.hit - 110 - age * 30);
  g.scale(scale, scale);
  g.globalAlpha = age > 0.35 ? 1 - (age - 0.35) / 0.15 : 1;
  g.font = `italic 46px ${FONT_DISPLAY}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = 8;
  g.strokeStyle = PALETTE.ink;
  g.strokeText(p.text, 0, 0);
  g.fillStyle = p.color;
  g.fillText(p.text, 0, 0);
  if (p.sub) {
    g.font = `700 18px ${FONT_UI}`;
    g.lineWidth = 5;
    g.strokeText(p.sub, 0, 34);
    g.fillStyle = PALETTE.white;
    g.fillText(p.sub, 0, 34);
  }
  g.restore();
}
