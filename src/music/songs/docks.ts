import type { SongDef } from '../song';

/** Chapitre 1 — les Docks : Gros Bourdon, trap lourde et cornes de brume. */
export const docks: SongDef = {
  id: 'docks',
  title: 'Basse Marée',
  genre: 'Trap portuaire · 96 BPM',
  tempo: [{ bar: 0, bpm: 96 }],
  leadInBeats: 4,
  sections: [
    { name: 'Brume', bars: 4, role: 'intro', intensity: 0 },
    { name: 'Premiers coups', bars: 8, role: 'hero', intensity: 1 },
    { name: 'Corne de brume', bars: 8, role: 'boss', intensity: 2 },
    { name: 'Bras de fer', bars: 8, role: 'duel', intensity: 2 },
    { name: 'Marée basse', bars: 4, role: 'break', intensity: 1 },
    { name: 'Tempête', bars: 8, role: 'duel', intensity: 3 },
    { name: 'Raz-de-marée', bars: 8, role: 'climax', intensity: 3 },
    { name: 'Accalmie', bars: 4, role: 'outro', intensity: 2 },
  ],
  progression: ['Dm@3', 'Dm@3', 'Bb@2', 'A@2'],
  drums: [
    { kick: 'x...............', hat: 'x.......x.......' },
    { kick: 'x......x..x.....', snare: '........x.......', hat: 'x.x.x.x.x.x.x.x.' },
    { kick: 'x......x..x..x..', snare: '........X.......', hat: 'x.x.x.x.x.xxx.x.', rim: '...x.........x..' },
    { kick: 'x.x....x..x..x..', snare: '........X.......', clap: '........x.......', hat: 'xxx.x.xxx.xxxxxx', openhat: '......x.........' },
  ],
  bass: { inst: 'sub', pattern: 'x------x--x-----', octave: 1 },
  pad: { inst: 'pad' },
  hero: {
    inst: 'saw',
    motifs: [
      'D5:2 _:2 D5:2 F5:2 _:2 E5:2 D5:4',
      'A4:2 _:2 C5:2 D5:2 _:4 F5:4',
      'D5:2 F5:2 G5:2 _:2 A5:2 G5:2 F5:4',
      'F5:2 E5:2 D5:2 _:2 C5:2 D5:2 A4:4',
      'D5:1 D5:1 _:2 F5:2 _:2 G5:1 G5:1 _:2 A5:4',
      'A5:2 G5:2 F5:2 E5:2 D5:2 C5:2 D5:4',
    ],
  },
  boss: {
    inst: 'brass',
    octaveShift: -1,
    motifs: [
      'D4:4 _:4 D4:2 D4:2 _:4',
      '_:4 F4:4 _:2 E4:2 D4:4',
      'D4:2 _:2 D4:2 _:2 A3:4 _:4',
      'Bb3:4 _:2 A3:2 _:4 D4:4',
      'D4:2 D4:2 _:2 F4:2 _:2 E4:2 _:4',
    ],
  },
  flavour: ({ section, barInSection, add }) => {
    // chaînes de grue : petite cloche métallique en fin de phrase
    if (section.intensity >= 2 && barInSection % 4 === 3) add('bell', 12, 4, [74], 0.35);
  },
};
