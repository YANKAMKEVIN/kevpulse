import { describe, expect, it } from 'vitest';
import { arrange } from '../src/music/arrange';
import { SONGS } from '../src/music/songs';
import { generateChart } from '../src/chart/generator';
import { validateChart } from '../src/chart/validate';
import { DIFFICULTIES, type Chart } from '../src/chart/types';

const songs = SONGS.map((d) => arrange(d));

describe('génération des partitions', () => {
  for (const song of songs) {
    for (const d of DIFFICULTIES) {
      it(`${song.def.id} / ${d} est jouable`, () => {
        const c = generateChart(song, d);
        expect(validateChart(c)).toEqual([]);
        expect(c.notes.length).toBeGreaterThan(40);
        expect(c.koFrom).toBeGreaterThan(c.duration * 0.4);
        expect(c.koFrom).toBeLessThan(c.duration);
        expect(c.notes.some((n) => n.kind === 'guard')).toBe(true);
        expect(c.notes.some((n) => n.kind === 'strike')).toBe(true);
      });
    }
    it(`${song.def.id} : la densité monte avec la difficulté`, () => {
      const [f, n, e] = DIFFICULTIES.map((d) => generateChart(song, d).notes.length);
      expect(f).toBeLessThan(n as number);
      expect(n).toBeLessThanOrEqual(e as number);
    });
  }
  it('est déterministe', () => {
    const a = generateChart(songs[1]!, 'expert');
    const b = generateChart(songs[1]!, 'expert');
    expect(a).toEqual(b);
  });
  it('les couloirs sont tous utilisés', () => {
    const c = generateChart(songs[3]!, 'normal');
    for (const lane of [0, 1, 2, 3]) expect(c.notes.some((n) => n.lane === lane)).toBe(true);
  });
});

describe('validation', () => {
  const base: Chart = { songId: 'x', difficulty: 'normal', duration: 10, koFrom: 8, notes: [] };
  it('repère les problèmes', () => {
    const issues = validateChart({
      ...base,
      notes: [
        { id: 0, time: 2, lane: 0, kind: 'strike' },
        { id: 1, time: 1, lane: 1, kind: 'strike' },
        { id: 2, time: 1.02, lane: 1, kind: 'strike' },
        { id: 3, time: 12, lane: 2, kind: 'strike' },
        { id: 4, time: 5, lane: 3, kind: 'hold', end: 5.1 },
      ],
    });
    expect(issues.some((i) => i.includes('hors ordre'))).toBe(true);
    expect(issues.some((i) => i.includes('trop proche'))).toBe(true);
    expect(issues.some((i) => i.includes('hors de la musique'))).toBe(true);
    expect(issues.some((i) => i.includes('tenue'))).toBe(true);
  });
});
