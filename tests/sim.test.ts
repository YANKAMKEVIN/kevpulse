import { describe, expect, it } from 'vitest';
import { Fight } from '../src/fight/fight';
import { judge, JUDGE_SCORE, WINDOWS } from '../src/fight/judge';
import { BALANCE, comboMultiplier } from '../src/fight/balance';
import { TempoMap } from '../src/music/tempo';
import type { Chart, ChartNote, Lane } from '../src/chart/types';

const tempo = new TempoMap([{ bar: 0, bpm: 120 }], 40);
const mk = (notes: Array<Omit<ChartNote, 'id'>>, extra: Partial<Chart> = {}): Chart => ({
  songId: 't', difficulty: 'normal', duration: 60, koFrom: 1000, notes: notes.map((n, id) => ({ ...n, id })), ...extra,
});
const strikes = (n: number, gap = 0.5, start = 1): Array<Omit<ChartNote, 'id'>> =>
  Array.from({ length: n }, (_, i) => ({ time: start + i * gap, lane: (i % 4) as Lane, kind: 'strike' as const }));

describe('fenêtres de timing', () => {
  const eps = 1e-6;
  it('les fenêtres sont emboîtées', () => {
    expect(WINDOWS.parfait).toBeLessThan(WINDOWS.super);
    expect(WINDOWS.super).toBeLessThan(WINDOWS.bien);
  });
  for (const sign of [1, -1]) {
    const side = sign > 0 ? 'en retard' : 'en avance';
    it(`bornes exactes ${side}`, () => {
      expect(judge(sign * WINDOWS.parfait)).toBe('parfait');
      expect(judge(sign * (WINDOWS.parfait + eps))).toBe('super');
      expect(judge(sign * WINDOWS.super)).toBe('super');
      expect(judge(sign * (WINDOWS.super + eps))).toBe('bien');
      expect(judge(sign * WINDOWS.bien)).toBe('bien');
      expect(judge(sign * (WINDOWS.bien + eps))).toBeNull();
    });
    it(`un appui ${side} au bord de la fenêtre « bien » touche la note, juste au-delà non`, () => {
      const f = new Fight(mk([{ time: 2, lane: 1, kind: 'strike' }]), tempo);
      expect(f.press(1, 2 + sign * (WINDOWS.bien + 0.002))).toBeNull();
      expect(f.press(1, 2 + sign * (WINDOWS.bien - 0.002))?.result).toBe('bien');
    });
  }
  it('le jugement Raté tombe dès que la fenêtre est dépassée, pas avant', () => {
    const f = new Fight(mk([{ time: 2, lane: 0, kind: 'strike' }]), tempo);
    f.update(2 + WINDOWS.bien - 0.001);
    expect(f.notes[0]?.result).toBeNull();
    f.update(2 + WINDOWS.bien + 0.001);
    expect(f.notes[0]?.result).toBe('rate');
    expect(f.press(0, 2.05)).toBeNull();
  });
  it('un appui dans le mauvais couloir ne consomme pas la note', () => {
    const f = new Fight(mk([{ time: 2, lane: 0, kind: 'strike' }]), tempo);
    expect(f.press(3, 2)).toBeNull();
    expect(f.press(0, 2.01)?.result).toBe('parfait');
  });
  it('deux notes rapprochées du même couloir sont prises dans l\'ordre', () => {
    const f = new Fight(mk([{ time: 2, lane: 0, kind: 'strike' }, { time: 2.1, lane: 0, kind: 'strike' }]), tempo);
    expect(f.press(0, 2.06)?.note.id).toBe(0);
    expect(f.press(0, 2.1)?.note.id).toBe(1);
  });
  it('un accord (deux couloirs au même instant) se joue en deux appuis', () => {
    const f = new Fight(mk([{ time: 2, lane: 0, kind: 'guard' }, { time: 2, lane: 3, kind: 'guard' }]), tempo);
    expect(f.press(0, 2)?.note.id).toBe(0);
    expect(f.press(3, 2)?.note.id).toBe(1);
    expect(f.stats().parfait).toBe(2);
  });
});

describe('combos et score', () => {
  it('le combo monte, se casse sur un raté et garde le meilleur', () => {
    const notes = strikes(6);
    const f = new Fight(mk(notes), tempo);
    for (let i = 0; i < 3; i++) f.press(notes[i]!.lane, notes[i]!.time);
    expect(f.combo).toBe(3);
    f.update(notes[3]!.time + 0.2); // note 3 ratée
    expect(f.combo).toBe(0);
    f.press(notes[4]!.lane, notes[4]!.time);
    expect(f.combo).toBe(1);
    expect(f.maxCombo).toBe(3);
    expect(f.stats().maxCombo).toBe(3);
  });
  it('le score applique la valeur du jugement et le multiplicateur de combo', () => {
    const notes = strikes(3);
    const f = new Fight(mk(notes), tempo);
    f.press(notes[0]!.lane, notes[0]!.time);
    f.press(notes[1]!.lane, notes[1]!.time + 0.08); // super
    f.press(notes[2]!.lane, notes[2]!.time - 0.12); // bien
    const expected = JUDGE_SCORE.parfait * comboMultiplier(1) + JUDGE_SCORE.super * comboMultiplier(2) + JUDGE_SCORE.bien * comboMultiplier(3);
    expect(f.stats().score).toBe(Math.round(expected));
    expect(f.stats().accuracy).toBeCloseTo((1 + 0.75 + 0.45) / 3, 5);
  });
  it('les dégâts au boss croissent avec le combo', () => {
    const notes = strikes(60, 0.25);
    const f = new Fight(mk(notes, { duration: 100 }), tempo);
    const hits: number[] = [];
    f.on('damage', (e) => { if (e.source === 'strike') hits.push(e.amount); });
    for (const n of notes) f.press(n.lane, n.time);
    expect(hits[hits.length - 1]).toBeGreaterThan(hits[0]!);
    expect(hits[0]).toBeCloseTo(BALANCE.strikeDamage * comboMultiplier(1), 6);
  });
  it('la jauge de fièvre se remplit selon le jugement, pas sur un raté', () => {
    const notes = strikes(4);
    const f = new Fight(mk(notes), tempo);
    f.press(notes[0]!.lane, notes[0]!.time);
    expect(f.fever).toBeCloseTo(BALANCE.feverGain.parfait, 6);
    f.press(notes[1]!.lane, notes[1]!.time + 0.12);
    expect(f.fever).toBeCloseTo(BALANCE.feverGain.parfait + BALANCE.feverGain.bien, 6);
    f.update(notes[2]!.time + 0.3);
    expect(f.fever).toBeCloseTo(BALANCE.feverGain.parfait + BALANCE.feverGain.bien, 6);
  });
  it('une parade parfaite remplit plus la jauge qu\'une frappe parfaite', () => {
    const f = new Fight(mk([{ time: 1, lane: 0, kind: 'guard' }]), tempo);
    f.press(0, 1);
    expect(f.fever).toBeCloseTo(BALANCE.feverGain.guardParfait, 6);
    expect(BALANCE.feverGain.guardParfait).toBeGreaterThan(BALANCE.feverGain.parfait);
  });
});

describe('adversaire (attaques du boss)', () => {
  it('les dégâts d\'une attaque non parée dépendent de la difficulté', () => {
    for (const d of ['facile', 'normal', 'expert'] as const) {
      const f = new Fight(mk([{ time: 1, lane: 2, kind: 'guard' }], { difficulty: d }), tempo);
      f.update(2);
      expect(f.playerHp).toBe(BALANCE.playerMaxHp - BALANCE.guardHit[d]);
    }
  });
  it('une parade « super » protège sans contre-attaquer', () => {
    const f = new Fight(mk([{ time: 1, lane: 2, kind: 'guard' }]), tempo);
    const dmg: string[] = [];
    f.on('damage', (e) => dmg.push(e.source));
    f.press(2, 1.08);
    f.update(2);
    expect(dmg).toEqual([]);
    expect(f.playerHp).toBe(BALANCE.playerMaxHp);
  });
  it('pendant la fièvre, les attaques ratées ne blessent pas', () => {
    const notes = [...strikes(29, 0.25), { time: 9, lane: 1 as Lane, kind: 'guard' as const }];
    const f = new Fight(mk(notes), tempo);
    for (let i = 0; i < 29; i++) f.press(notes[i]!.lane, notes[i]!.time);
    expect(f.fever).toBe(1);
    expect(f.activateFever(8.5)).toBe(true);
    f.update(9.5);
    expect(f.playerHp).toBe(BALANCE.playerMaxHp);
  });
  it('le boss passe en phase 2 puis 3 en perdant ses PV, une seule fois chacune', () => {
    const notes = strikes(80, 0.25);
    const f = new Fight(mk(notes, { duration: 100, koFrom: 0 }), tempo);
    const phases: number[] = [];
    f.on('phase', (e) => phases.push(e.phase));
    for (const n of notes) f.press(n.lane, n.time);
    expect(phases).toEqual([2, 3]);
    expect(f.status).toBe('won');
  });
  it('après la fin du combat, plus rien ne bouge', () => {
    const f = new Fight(mk([{ time: 1, lane: 0, kind: 'guard' }], { duration: 2 }), tempo);
    f.update(3);
    expect(f.status).toBe('lost');
    const hp = f.playerHp;
    f.update(10);
    expect(f.press(0, 10)).toBeNull();
    expect(f.playerHp).toBe(hp);
  });
});
