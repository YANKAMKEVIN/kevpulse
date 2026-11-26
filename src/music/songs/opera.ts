import type { SongDef } from '../song';

/** Chapitre 2 — le toit de l'Opéra : Lady Pizzicato, électro-swing et cordes pincées. */
export const opera: SongDef = {
  id: 'opera',
  title: 'Pizzicato Furioso',
  genre: 'Électro-swing · 124 BPM',
  tempo: [{ bar: 0, bpm: 124 }],
  swing: 0.55,
  leadInBeats: 4,
  sections: [
    { name: 'Lever de rideau', bars: 4, role: 'intro', intensity: 1 },
    { name: 'En garde', bars: 8, role: 'boss', intensity: 1 },
    { name: 'Riposte', bars: 8, role: 'hero', intensity: 2 },
    { name: 'Duo', bars: 12, role: 'duel', intensity: 2 },
    { name: 'Entracte', bars: 4, role: 'break', intensity: 1 },
    { name: 'Crescendo', bars: 8, role: 'duel', intensity: 3 },
    { name: 'Grand final', bars: 8, role: 'climax', intensity: 3 },
    { name: 'Rappel', bars: 4, role: 'outro', intensity: 2 },
  ],
  progression: ['Gm@3', 'Eb@3', 'Cm@3', 'D7@3'],
  drums: [
    { kick: 'x.......x.......', hat: '..x...x...x...x.' },
    { kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.' },
    { kick: 'x...x...x...x...', clap: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', openhat: '..x...x...x...x.' },
    { kick: 'x...x...x...x.x.', snare: '....X.......X...', clap: '....x.......x...', hat: 'x.xxx.xxx.xxx.xx', openhat: '..x...x...x...x.' },
  ],
  bass: { inst: 'bass', pattern: 'x...5...o...5...', octave: 2 },
  pad: { inst: 'stab', rhythm: '..x-..x-..x-..x-' },
  hero: {
    inst: 'brass',
    motifs: [
      'G4:2 Bb4:2 D5:2 _:2 C5:2 Bb4:2 G4:4',
      'D5:2 _:2 D5:2 Eb5:2 D5:2 C5:2 Bb4:4',
      'G4:2 A4:2 Bb4:2 C5:2 D5:4 G5:4',
      'F5:2 Eb5:2 D5:2 C5:2 Bb4:2 A4:2 G4:4',
      'Bb4:2 _:2 Bb4:2 D5:2 _:2 F5:2 Eb5:2 D5:2',
      'G5:4 F5:2 Eb5:2 D5:2 C5:2 D5:4',
    ],
  },
  boss: {
    inst: 'pluck',
    motifs: [
      'G4:2 G4:2 _:2 Bb4:2 _:2 A4:2 _:4',
      'D5:2 _:2 C5:2 _:2 Bb4:2 _:2 A4:2 _:2',
      '_:2 G4:2 _:2 G4:2 D5:2 _:2 D5:4',
      'Eb5:2 D5:2 C5:2 _:2 D5:2 _:2 G4:4',
      'G4:2 Bb4:2 D5:2 G5:2 _:2 F#5:2 _:4',
    ],
  },
  flavour: ({ section, barInSection, bar, add }) => {
    // cordes frottées : le violin de Lady Pizzicato chante pendant l'entracte et le final
    if (section.role === 'break' || (section.role === 'climax' && barInSection % 2 === 0)) {
      const line = [79, 75, 72, 74];
      add('violin', 0, 16, [line[bar % 4] as number], section.role === 'break' ? 0.6 : 0.4);
    }
  },
};
