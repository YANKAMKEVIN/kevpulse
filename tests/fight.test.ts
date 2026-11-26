import { describe, expect, it } from 'vitest';
import { Fight, maxDamage } from '../src/fight/fight';
import { judge, rankFor, starsFor } from '../src/fight/judge';
import { BALANCE, comboMultiplier } from '../src/fight/balance';
import { TempoMap } from '../src/music/tempo';
import type { Chart, ChartNote } from '../src/chart/types';
import { arrange } from '../src/music/arrange';
import { SONGS } from '../src/music/songs';
import { generateChart } from '../src/chart/generator';
import { simulate } from '../src/fight/simulate';
import { BOTS, planBot } from '../src/fight/bot';

const tempo = new TempoMap([{ bar: 0, bpm: 120 }], 40);
const mk = (notes: Array<Omit<ChartNote, 'id'>>, extra: Partial<Chart> = {}): Chart => ({
  songId: 't', difficulty: 'normal', duration: 60, koFrom: 1000, notes: notes.map((n, id) => ({ ...n, id })), ...extra,
});

describe('jugement', () => {
  it('classe les écarts', () => {
    expect(judge(0)).toBe('parfait');
    expect(judge(-0.05)).toBe('parfait');
    expect(judge(0.08)).toBe('super');
    expect(judge(-0.13)).toBe('bien');
    expect(judge(0.2)).toBeNull();
  });
  it('attribue rangs et étoiles', () => {
    expect(rankFor(0.97, true)).toBe('S');
    expect(rankFor(0.9, true)).toBe('A');
    expect(rankFor(0.8, true)).toBe('B');
    expect(rankFor(0.5, true)).toBe('C');
    expect(rankFor(1, false)).toBe('D');
    expect(starsFor('S')).toBe(3);
    expect(starsFor('A')).toBe(2);
    expect(starsFor('C')).toBe(1);
    expect(starsFor('D')).toBe(0);
  });
  it('le combo augmente les dégâts, plafonné', () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(1000)).toBe(comboMultiplier(BALANCE.comboCap));
  });
});

describe('combat', () => {
  it('une frappe parfaite blesse le boss et monte le combo', () => {
    const f = new Fight(mk([{ time: 1, lane: 0, kind: 'strike' }, { time: 2, lane: 1, kind: 'strike' }]), tempo);
    const judged: string[] = [];
    f.on('judge', (e) => judged.push(e.result));
    expect(f.press(0, 1.01)?.result).toBe('parfait');
    expect(f.combo).toBe(1);
    expect(f.bossHp).toBeLessThan(f.bossMaxHp);
    expect(f.press(3, 2)).toBeNull();
    expect(judged).toEqual(['parfait']);
  });
  it('rater une parade blesse le joueur et casse le combo', () => {
    const f = new Fight(mk([{ time: 1, lane: 0, kind: 'strike' }, { time: 2, lane: 2, kind: 'guard' }]), tempo);
    f.press(0, 1);
    f.update(2.5);
    expect(f.combo).toBe(0);
    expect(f.playerHp).toBe(BALANCE.playerMaxHp - BALANCE.guardHit.normal);
    expect(f.stats().rate).toBe(1);
  });
  it('une parade parfaite contre-attaque', () => {
    const f = new Fight(mk([{ time: 1, lane: 2, kind: 'guard' }, { time: 3, lane: 0, kind: 'strike' }]), tempo);
    const dmg: string[] = [];
    f.on('damage', (e) => dmg.push(`${e.target}:${e.source}`));
    f.press(2, 1);
    expect(dmg).toEqual(['boss:counter']);
  });
  it('ignore un appui trop tôt', () => {
    const f = new Fight(mk([{ time: 1, lane: 0, kind: 'strike' }]), tempo);
    expect(f.press(0, 0.5)).toBeNull();
    expect(f.notes[0]?.result).toBeNull();
  });
  it('les tenues rapportent des dégâts, même relâchées trop tôt', () => {
    const f = new Fight(mk([{ time: 1, lane: 1, kind: 'hold', end: 2 }, { time: 5, lane: 1, kind: 'hold', end: 6 }]), tempo);
    const breaks: number[] = [];
    f.on('holdBreak', (e) => breaks.push(e.note.id));
    f.press(1, 1);
    f.update(1.5);
    expect(f.notes[0]?.holding).toBe(true);
    const before = f.bossHp;
    f.update(2.01);
    expect(f.bossHp).toBeLessThan(before);
    expect(f.notes[0]?.holdDone).toBe(true);
    f.press(1, 5);
    f.release(1, 5.3);
    expect(breaks).toEqual([1]);
    f.release(2, 5.4);
  });
  it('relâcher en fin de tenue la valide entièrement', () => {
    const f = new Fight(mk([{ time: 1, lane: 1, kind: 'hold', end: 2 }]), tempo);
    f.press(1, 1);
    let total = 0;
    f.on('damage', (e) => { total += e.amount; });
    f.release(1, 1.95);
    expect(total).toBeCloseTo(BALANCE.holdBonusPerSecond, 1);
  });
  it('la fièvre double les dégâts, protège et soigne', () => {
    const notes = Array.from({ length: 40 }, (_, i) => ({ time: 1 + i * 0.5, lane: (i % 4) as 0 | 1 | 2 | 3, kind: 'strike' as const }));
    notes.push({ time: 40, lane: 0, kind: 'guard' as unknown as 'strike' });
    const f = new Fight(mk(notes, { duration: 100, koFrom: 1000 }), tempo);
    const events: string[] = [];
    f.on('feverReady', () => events.push('ready'));
    f.on('feverStart', () => events.push('start'));
    f.on('feverEnd', () => events.push('end'));
    expect(f.activateFever(0)).toBe(false);
    for (let i = 0; i < 29; i++) f.press(notes[i]!.lane, notes[i]!.time);
    expect(f.fever).toBe(1);
    f.playerHp = 50;
    expect(f.activateFever(15.1)).toBe(true);
    expect(f.playerHp).toBe(60);
    expect(f.feverActiveAt(16)).toBe(true);
    expect(f.activateFever(16)).toBe(false);
    let dealt = 0;
    f.on('damage', (e) => { if (e.target === 'boss') dealt = e.amount; });
    f.press(notes[29]!.lane, notes[29]!.time);
    expect(dealt).toBeGreaterThan(BALANCE.strikeDamage * 1.9);
    f.update(30);
    expect(events).toEqual(['ready', 'start', 'end']);
    expect(f.feverActive).toBe(false);
  });
  it('le boss tient jusqu\'au final puis tombe', () => {
    const notes = Array.from({ length: 30 }, (_, i) => ({ time: 1 + i * 0.5, lane: 0 as const, kind: 'strike' as const }));
    const f = new Fight(mk(notes, { koFrom: 12 }), tempo);
    const ends: string[] = [];
    f.on('end', (e) => ends.push(e.status));
    for (const n of notes) {
      f.press(n.lane, n.time);
      if (n.time < 12) expect(f.bossHp).toBeGreaterThanOrEqual(1);
    }
    expect(f.status).toBe('won');
    expect(ends).toEqual(['won']);
    expect(f.endTime).toBeGreaterThanOrEqual(12);
    expect(f.press(0, 20)).toBeNull();
    expect(f.stats().rank).not.toBe('D');
  });
  it('perd par K.-O. ou à la fin du temps', () => {
    const guards = Array.from({ length: 20 }, (_, i) => ({ time: 1 + i, lane: 1 as const, kind: 'guard' as const }));
    const f = new Fight(mk(guards, { difficulty: 'expert' }), tempo);
    f.update(30);
    expect(f.status).toBe('lost');
    expect(f.lossReason).toBe('ko');
    const g = new Fight(mk([{ time: 1, lane: 0, kind: 'strike' }], { duration: 5 }), tempo);
    g.update(6);
    expect(g.lossReason).toBe('temps');
    g.update(7);
    expect(g.activateFever(7)).toBe(false);
  });
  it('maxDamage tient compte des tenues', () => {
    const a = maxDamage(mk([{ time: 1, lane: 0, kind: 'strike' }]));
    const b = maxDamage(mk([{ time: 1, lane: 0, kind: 'hold', end: 2 }]));
    expect(b).toBeGreaterThan(a);
  });
});

describe('équilibrage par bots', () => {
  for (const def of SONGS) {
    const song = arrange(def);
    it(`${def.id} : le bot parfait gagne partout avec le rang S, au final`, () => {
      for (const d of ['facile', 'normal', 'expert'] as const) {
        const chart = generateChart(song, d);
        const r = simulate(chart, song.tempo, BOTS.parfait);
        expect(r.status).toBe('won');
        expect(r.rank).toBe('S');
        expect(r.endTime).toBeGreaterThanOrEqual(chart.koFrom);
      }
    });
    it(`${def.id} : un joueur moyen gagne en normal, un débutant perd en expert`, () => {
      expect(simulate(generateChart(song, 'normal'), song.tempo, BOTS.moyen, 7).status).toBe('won');
      expect(simulate(generateChart(song, 'expert'), song.tempo, BOTS.debutant, 7).status).toBe('lost');
    });
  }
  it('le plan du bot est déterministe et ordonné', () => {
    const song = arrange(SONGS[0]!);
    const chart = generateChart(song, 'normal');
    const a = planBot(chart, BOTS.moyen, 5);
    expect(a).toEqual(planBot(chart, BOTS.moyen, 5));
    for (let i = 1; i < a.length; i++) expect(a[i]!.time).toBeGreaterThanOrEqual(a[i - 1]!.time);
  });
});
