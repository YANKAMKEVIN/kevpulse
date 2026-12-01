import { describe, expect, it } from 'vitest';
import { Fight } from '../src/fight/fight';
import { GUIDE_LEAD_IN, GUIDE_NOW, guidedStart, guideIndex, guideLane, guideNow, HAND_PATH } from '../src/fight/guide';
import { TempoMap } from '../src/music/tempo';
import { arrange } from '../src/music/arrange';
import { songById } from '../src/music/songs';
import { generateChart } from '../src/chart/generator';
import type { Chart } from '../src/chart/types';

const tempo = new TempoMap([{ bar: 0, bpm: 120 }], 40);
const chart: Chart = {
  songId: 't', difficulty: 'normal', duration: 60, koFrom: 1000,
  notes: [{ id: 0, time: 5, lane: 2, kind: 'strike' }, { id: 1, time: 6, lane: 0, kind: 'guard' }, { id: 2, time: 7, lane: 3, kind: 'strike' }],
};

describe('premier geste guidé', () => {
  it('désigne le couloir de la première note tant que rien n’est joué', () => {
    const f = new Fight(chart, tempo);
    expect(guideLane(f.notes, 0, false)).toBe(2);
    expect(guideNow(f.notes, 0, false)).toBe(false);
    expect(guideNow(f.notes, 5 - GUIDE_NOW + 0.01, false)).toBe(true);
  });
  it('rien à montrer une fois le premier geste fait (drapeau de la sauvegarde)', () => {
    const f = new Fight(chart, tempo);
    expect(guideLane(f.notes, 0, true)).toBe(-1);
    expect(guideNow(f.notes, 5, true)).toBe(false);
  });
  it('une note ratée laisse la main désigner la suivante', () => {
    const f = new Fight(chart, tempo);
    f.update(5.5);
    expect(f.notes[0]?.result).toBe('rate');
    expect(guideIndex(f.notes, 5.5, false)).toBe(1);
    expect(guideLane(f.notes, 5.5, false)).toBe(0);
  });
  it('après la dernière note, la main disparaît', () => {
    const f = new Fight(chart, tempo);
    f.update(30);
    expect(guideLane(f.notes, 30, false)).toBe(-1);
  });
  it('la leçon guidée saute l’introduction : première note quelques secondes après le début', () => {
    const song = arrange(songById('boutique'));
    const first = generateChart(song, 'normal').notes[0]!.time;
    expect(first).toBeGreaterThan(10);
    const from = guidedStart(first, false);
    expect(first - from).toBe(GUIDE_LEAD_IN);
    expect(guidedStart(first, true)).toBe(0);
    expect(guidedStart(2, false)).toBe(0);
    expect(guidedStart(Number.NaN, false)).toBe(0);
  });
  it('la main est un tracé SVG fermé', () => {
    expect(HAND_PATH).toMatch(/^M[\d .VHLAa-z-]+z$/);
  });
});
