import type { SongDef } from '../song';

/** Chapitre 4 — la Tour du Métronome : le maître du silence accélère sans cesse. */
export const tour: SongDef = {
  id: 'tour',
  title: 'Mécanique du Silence',
  genre: 'Drum & bass horloger · 140 → 166 BPM',
  tempo: [{ bar: 0, bpm: 140 }, { bar: 24, bpm: 150 }, { bar: 52, bpm: 166 }],
  leadInBeats: 4,
  sections: [
    { name: 'Tic-tac', bars: 8, role: 'intro', intensity: 1 },
    { name: 'Le balancier', bars: 8, role: 'boss', intensity: 2 },
    { name: 'Contre-temps', bars: 8, role: 'hero', intensity: 2 },
    { name: 'Accélération', bars: 8, role: 'duel', intensity: 2 },
    { name: 'Rouages', bars: 4, role: 'break', intensity: 1 },
    { name: 'Mécanique', bars: 8, role: 'boss', intensity: 3 },
    { name: 'Engrenage', bars: 8, role: 'duel', intensity: 3 },
    { name: 'Minuit', bars: 12, role: 'climax', intensity: 3 },
    { name: 'Le temps reprend', bars: 4, role: 'outro', intensity: 2 },
  ],
  progression: ['Am@3', 'F@3', 'Dm@3', 'E@3'],
  drums: [
    { kick: 'x.........x.....', rim: 'x...x...x...x...' },
    { kick: 'x.........x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.x.' },
    { kick: 'x.........x..x..', snare: '....X..x.x..X...', hat: 'x.xxx.x.x.xxx.x.', openhat: '..............x.' },
    { kick: 'x.x.......x..x..', snare: '....X..x.x..X..x', hat: 'xxxxxxxxxxxxxxxx', openhat: '......x.......x.' },
  ],
  bass: { inst: 'reese', pattern: 'x-------x---5---', octave: 1 },
  pad: { inst: 'pad' },
  hero: {
    inst: 'lead',
    motifs: [
      'A5:2 C6:2 E6:2 _:2 D6:2 C6:2 A5:4',
      'E6:1 E6:1 _:2 D6:2 C6:2 _:2 B5:2 A5:4',
      'A5:1 B5:1 C6:2 _:2 E6:2 G6:2 _:2 E6:4',
      'F6:2 E6:2 D6:2 C6:2 B5:2 C6:2 _:2 A5:2',
      'A5:2 _:1 A5:1 C6:2 _:1 C6:1 E6:2 D6:2 C6:4',
      'C6:1 D6:1 E6:2 F6:2 E6:2 D6:1 C6:1 B5:2 A5:4',
      'E6:1 D6:1 C6:1 B5:1 A5:2 _:2 A5:1 C6:1 E6:2 A6:4',
    ],
  },
  boss: {
    inst: 'bell',
    motifs: [
      'A5:4 _:4 E5:4 _:4',
      'A5:2 _:2 A5:2 _:2 G#5:4 E5:4',
      '_:2 E5:2 _:2 E5:2 F5:2 _:2 E5:4',
      'A5:2 G#5:2 _:2 E5:2 _:2 D5:2 E5:4',
      'C6:2 _:2 B5:2 _:2 A5:2 _:2 G#5:2 _:2',
      'E5:1 E5:1 _:2 A5:2 _:2 E5:1 E5:1 _:2 B5:4',
    ],
  },
  flavour: ({ section, add }) => {
    // le tic-tac permanent du Métronome
    if (section.role !== 'outro') for (let s = 0; s < 16; s += 4) add('tick', s, 1, [0], s === 0 ? 0.9 : 0.55);
  },
};
