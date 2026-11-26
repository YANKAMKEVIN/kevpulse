import { describe, expect, it } from 'vitest';
import { chord, chordRoot, midi, midiToFreq } from '../src/music/theory';
import { TempoMap } from '../src/music/tempo';
import { arrange, parseMotif } from '../src/music/arrange';
import { SONGS, songById } from '../src/music/songs';

describe('théorie musicale', () => {
  it('convertit les noms de notes en MIDI', () => {
    expect(midi('C4')).toBe(60);
    expect(midi('A4')).toBe(69);
    expect(midi('F#3')).toBe(54);
    expect(midi('Bb2')).toBe(46);
    expect(() => midi('H2')).toThrow();
  });
  it('donne 440 Hz pour le La 4', () => {
    expect(midiToFreq(69)).toBeCloseTo(440);
    expect(midiToFreq(81)).toBeCloseTo(880);
  });
  it('construit les accords', () => {
    expect(chord('C@4')).toEqual([60, 64, 67]);
    expect(chord('Dm7@3')).toEqual([50, 53, 57, 60]);
    expect(chordRoot('A@2')).toBe(45);
    expect(() => chord('Cxyz@3')).toThrow();
    expect(() => chord('@3')).toThrow();
  });
});

describe('carte de tempo', () => {
  it('place les mesures à tempo constant', () => {
    const t = new TempoMap([{ bar: 0, bpm: 120 }], 8);
    expect(t.time(1)).toBeCloseTo(2);
    expect(t.time(0, 4)).toBeCloseTo(0.5);
    expect(t.duration).toBeCloseTo(16);
    expect(t.beatAt(1)).toBeCloseTo(2);
  });
  it('gère les changements de tempo et le décalage initial', () => {
    const t = new TempoMap([{ bar: 0, bpm: 120 }, { bar: 2, bpm: 60 }], 4, 1);
    expect(t.time(0)).toBeCloseTo(1);
    expect(t.time(2)).toBeCloseTo(5);
    expect(t.time(3)).toBeCloseTo(9);
    expect(t.bpmAt(3)).toBe(60);
    expect(t.beatAt(5)).toBeCloseTo(8);
    expect(t.beatAt(0)).toBeCloseTo(-2);
  });
  it('applique le swing aux croches de contretemps', () => {
    const straight = new TempoMap([{ bar: 0, bpm: 120 }], 2);
    const swung = new TempoMap([{ bar: 0, bpm: 120 }], 2, 0, 0.5);
    expect(swung.time(0, 2)).toBeGreaterThan(straight.time(0, 2));
    expect(swung.time(0, 4)).toBeCloseTo(straight.time(0, 4));
  });
  it('refuse une carte qui ne commence pas à la mesure 0', () => {
    expect(() => new TempoMap([{ bar: 1, bpm: 100 }], 4)).toThrow();
  });
});

describe('arrangement', () => {
  it('analyse un motif', () => {
    const m = parseMotif('D4:4 _:4 F4+A4:8');
    expect(m.length).toBe(1);
    expect(m.notes).toEqual([
      { step: 0, steps: 4, pitches: [62] },
      { step: 8, steps: 8, pitches: [65, 69] },
    ]);
    expect(parseMotif('C4 C4 C4 C4 C4 C4 C4 C4').notes).toHaveLength(8);
    expect(parseMotif('C4:16', -1).notes[0]?.pitches).toEqual([48]);
  });
  it('refuse les motifs mal formés', () => {
    expect(() => parseMotif('C4:3')).toThrow(/multiple/);
    expect(() => parseMotif('C4:0 C4:16')).toThrow(/Durée/);
  });
  it.each(SONGS.map((s) => [s.id]))('arrange « %s » sans erreur, avec appels et réponses', (id) => {
    const song = arrange(songById(id));
    expect(song.events.length).toBeGreaterThan(200);
    expect(song.events.some((e) => e.cue === 'hero')).toBe(true);
    expect(song.events.some((e) => e.cue === 'boss')).toBe(true);
    for (let i = 1; i < song.events.length; i++) {
      expect(song.events[i]!.time).toBeGreaterThanOrEqual(song.events[i - 1]!.time);
    }
    expect(song.duration).toBeGreaterThan(60);
    expect(song.duration).toBeLessThan(150);
    for (const e of song.events) {
      expect(Number.isFinite(e.time)).toBe(true);
      expect(e.dur).toBeGreaterThan(0);
    }
  });
  it('lève une erreur pour une chanson inconnue', () => {
    expect(() => songById('nope')).toThrow();
  });
  it('le Métronome accélère', () => {
    const song = arrange(songById('tour'));
    expect(song.tempo.bpmAt(0)).toBe(140);
    expect(song.tempo.bpmAt(60)).toBe(166);
  });
});
