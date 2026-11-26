import type { SongDef } from '../song';

/** Chapitre 0 — l'arrière-boutique de Mama Groove : funk boom-bap tranquille pour apprendre. */
export const boutique: SongDef = {
  id: 'boutique',
  title: 'Leçon de Groove',
  genre: 'Funk boom-bap · 92 BPM',
  tempo: [{ bar: 0, bpm: 92 }],
  swing: 0.25,
  leadInBeats: 4,
  sections: [
    { name: 'Intro', bars: 4, role: 'intro', intensity: 1 },
    { name: 'Frappe', bars: 4, role: 'hero', intensity: 1 },
    { name: 'Parade', bars: 4, role: 'boss', intensity: 1 },
    { name: 'Échange', bars: 8, role: 'duel', intensity: 2 },
    { name: 'Final', bars: 4, role: 'climax', intensity: 2 },
    { name: 'Outro', bars: 2, role: 'outro', intensity: 1 },
  ],
  progression: ['Dm7@3', 'G7@3', 'Cmaj7@3', 'Am7@3'],
  drums: [
    { kick: 'x.........x.....', hat: 'x...x...x...x...' },
    { kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
    { kick: 'x.....x.x.x...x.', snare: '....X.......X...', hat: 'x.xxx.x.x.xxx.x.', openhat: '..............x.' },
    { kick: 'x.x...x.x.x...x.', snare: '....X..x....X...', clap: '....x.......x...', hat: 'xxxxxxxxxxxxxxxx' },
  ],
  bass: { inst: 'bass', pattern: 'x..x..x.x.-o..5.', octave: 2 },
  pad: { inst: 'epiano', rhythm: 'x-----x-----x---' },
  hero: {
    inst: 'brass',
    motifs: [
      'D4:4 F4:4 A4:4 C5:4',
      'C5:4 A4:4 G4:4 E4:4',
      'D4:2 _:2 F4:2 _:2 A4:4 G4:4',
      'E4:4 G4:2 A4:2 C5:8',
      'A4:2 A4:2 _:4 G4:2 E4:2 D4:4',
      'C5:2 _:2 A4:2 C5:2 _:4 D5:4',
    ],
  },
  boss: {
    inst: 'stab',
    motifs: [
      '_:4 A3+C4:4 _:4 A3+C4:4',
      '_:4 G3+B3:4 _:4 G3+B3:4',
      'A3+C4:4 _:4 A3+C4:2 A3+C4:2 _:4',
      '_:4 E3+G3:2 E3+G3:2 _:4 G3+B3:4',
    ],
  },
};
