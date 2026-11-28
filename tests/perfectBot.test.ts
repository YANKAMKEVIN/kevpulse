import { describe, expect, it } from 'vitest';
import { arrange } from '../src/music/arrange';
import { SONGS } from '../src/music/songs';
import { generateChart, RULES } from '../src/chart/generator';
import { DIFFICULTIES, type Chart } from '../src/chart/types';
import { perfectFullRun, playabilityIssues, MAX_SIMULTANEOUS } from '../src/fight/fullRun';
import { TempoMap } from '../src/music/tempo';

const songs = SONGS.map((d) => arrange(d));

describe('bot parfait : chaque morceau joué jusqu\'à la dernière note', () => {
  for (const song of songs) {
    for (const d of DIFFICULTIES) {
      it(`${song.def.id} / ${d} : 100 % de parfaits, aucune note injouable`, () => {
        const chart = generateChart(song, d);
        const r = perfectFullRun(chart, song.tempo);
        expect(r.missed).toEqual([]);
        expect(r.judged).toBe(r.notes);
        expect(r.counts.parfait).toBe(r.notes);
        expect(r.maxCombo).toBe(r.notes);
        expect(r.playerHpLeft).toBeGreaterThan(0);
        expect(playabilityIssues(chart)).toEqual([]);
      });
    }
  }
});

describe('partitions calées sur le tempo', () => {
  for (const song of songs) {
    for (const d of DIFFICULTIES) {
      it(`${song.def.id} / ${d} : chaque note tombe sur la grille du BPM`, () => {
        const chart = generateChart(song, d);
        const grid = RULES[d].grid;
        const cued = song.events.filter((e) => e.cue !== undefined);
        const byTime = new Map(cued.map((e) => [e.time.toFixed(6), e]));
        const ids = new Set<number>();
        for (const n of chart.notes) {
          ids.add(n.id);
          const ev = byTime.get(n.time.toFixed(6));
          expect(ev, `note ${n.id} hors d'un temps musical`).toBeDefined();
          if (!ev) continue;
          expect(ev.step % grid).toBe(0);
          expect(n.time).toBeCloseTo(song.tempo.time(ev.bar, ev.step), 9);
          // appel-réponse : le boss attaque, Kaïa frappe
          expect(n.kind === 'guard').toBe(ev.cue === 'boss');
        }
        expect(ids.size).toBe(chart.notes.length);
        expect(chart.duration).toBeCloseTo(song.tempo.duration, 9);
      });
    }
    it(`${song.def.id} : le K.-O. n'est possible qu'à partir du final`, () => {
      const chart = generateChart(song, 'normal');
      const climax = song.def.sections.map((s) => s.role).lastIndexOf('climax');
      if (climax >= 0) expect(chart.koFrom).toBeCloseTo(song.tempo.time(song.sectionStarts[climax]!), 9);
    });
  }
  it('respecte l\'écart minimal entre deux notes et libère la main avant la suivante', () => {
    for (const song of songs) {
      for (const d of DIFFICULTIES) {
        const notes = generateChart(song, d).notes;
        for (let i = 1; i < notes.length; i++) {
          const gap = notes[i]!.time - notes[i - 1]!.time;
          if (gap > 1e-6) expect(gap).toBeGreaterThanOrEqual(RULES[d].minGap - 1e-6);
        }
        for (let i = 0; i < notes.length; i++) {
          const n = notes[i]!;
          if (n.kind !== 'hold') continue;
          const next = notes.slice(i + 1).find((m) => m.time > n.time);
          if (next) expect(n.end!).toBeLessThanOrEqual(next.time - 0.12 + 1e-9);
        }
      }
    }
  });
  it('suit les changements de tempo (Métronome 140 → 166 BPM)', () => {
    const tour = songs.find((s) => s.def.id === 'tour')!;
    const chart = generateChart(tour, 'expert');
    const last = chart.notes[chart.notes.length - 1]!;
    expect(tour.tempo.bpmAt(tour.totalBars - 1)).toBeGreaterThan(tour.tempo.bpmAt(0));
    const ev = tour.events.find((e) => e.cue && Math.abs(e.time - last.time) < 1e-9)!;
    expect(last.time).toBeCloseTo(tour.tempo.time(ev.bar, ev.step), 9);
  });
});

describe('détecteur de notes injouables', () => {
  const base: Chart = { songId: 'x', difficulty: 'expert', duration: 20, koFrom: 10, notes: [] };
  it(`signale plus de ${MAX_SIMULTANEOUS} couloirs à la fois`, () => {
    const issues = playabilityIssues({ ...base, notes: [
      { id: 0, time: 1, lane: 0, kind: 'hold', end: 3 },
      { id: 1, time: 2, lane: 1, kind: 'guard' },
      { id: 2, time: 2, lane: 2, kind: 'guard' },
    ] });
    expect(issues.some((i) => i.includes('3 couloirs'))).toBe(true);
  });
  it('signale un couloir occupé par une tenue et un doublon', () => {
    const issues = playabilityIssues({ ...base, notes: [
      { id: 0, time: 1, lane: 0, kind: 'hold', end: 3 },
      { id: 1, time: 2, lane: 0, kind: 'strike' },
      { id: 2, time: 5, lane: 2, kind: 'guard' },
      { id: 3, time: 5, lane: 2, kind: 'guard' },
    ] });
    expect(issues.some((i) => i.includes('déjà tenu'))).toBe(true);
    expect(issues.some((i) => i.includes('même instant'))).toBe(true);
  });
  it('accepte un accord à deux pouces après la fin d\'une tenue', () => {
    expect(playabilityIssues({ ...base, notes: [
      { id: 0, time: 1, lane: 0, kind: 'hold', end: 2 },
      { id: 1, time: 2, lane: 0, kind: 'guard' },
      { id: 2, time: 2, lane: 3, kind: 'guard' },
    ] })).toEqual([]);
  });
  it('le bot parfait signale une note impossible à jouer (après la fin de la musique)', () => {
    const tempo = new TempoMap([{ bar: 0, bpm: 120 }], 10);
    const r = perfectFullRun({ ...base, notes: [
      { id: 0, time: 1, lane: 0, kind: 'strike' },
      { id: 1, time: 25, lane: 1, kind: 'strike' },
    ] }, tempo);
    expect(r.missed).toEqual([1]);
    expect(r.judged).toBe(1);
  });
});
