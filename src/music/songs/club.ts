import type { SongDef } from '../song';

/** Chapitre 3 — le club Vortex : DJ Vortex, house tranchante et scratchs. */
export const club: SongDef = {
  id: 'club',
  title: 'Vortex 128',
  genre: 'House électrique · 128 BPM',
  tempo: [{ bar: 0, bpm: 128 }],
  leadInBeats: 4,
  sections: [
    { name: 'Ouverture des portes', bars: 4, role: 'intro', intensity: 0 },
    { name: 'Montée', bars: 4, role: 'intro', intensity: 1 },
    { name: 'Premier drop', bars: 8, role: 'hero', intensity: 2 },
    { name: 'Platines', bars: 8, role: 'boss', intensity: 2 },
    { name: 'Battle', bars: 8, role: 'duel', intensity: 2 },
    { name: 'Breakdown', bars: 8, role: 'break', intensity: 1 },
    { name: 'Second drop', bars: 16, role: 'climax', intensity: 3 },
    { name: 'Fermeture', bars: 4, role: 'outro', intensity: 2 },
  ],
  progression: ['Fm@3', 'Db@3', 'Ab@3', 'Eb@3'],
  drums: [
    { kick: 'x...x...x...x...' },
    { kick: 'x...x...x...x...', hat: '..x...x...x...x.' },
    { kick: 'x...x...x...x...', clap: '....X.......X...', hat: '..x...x...x...x.', openhat: '..x...x...x...x.', rim: 'x..x..x...x..x..' },
    { kick: 'x...x...x...x...', clap: '....X.......X...', snare: '...............x', hat: 'xxxxxxxxxxxxxxxx', openhat: '..x...x...x...x.' },
  ],
  bass: { inst: 'bass', pattern: '..x-..o-..x-..o-', octave: 2 },
  pad: { inst: 'pad' },
  hero: {
    inst: 'lead',
    motifs: [
      'F5:2 Ab5:2 C6:2 _:2 Bb5:2 Ab5:2 F5:4',
      'C6:1 C6:1 _:2 Bb5:2 Ab5:2 _:2 G5:2 F5:4',
      'F5:1 G5:1 Ab5:2 _:2 C6:2 Eb6:2 _:2 C6:4',
      'Eb6:2 C6:2 Bb5:2 Ab5:2 G5:2 Ab5:2 _:4',
      'F5:2 _:1 F5:1 Ab5:2 _:1 Ab5:1 C6:2 Bb5:2 Ab5:4',
      'Ab5:1 Bb5:1 C6:2 Db6:2 C6:2 Bb5:2 Ab5:2 F5:4',
    ],
  },
  boss: {
    inst: 'scratch',
    motifs: [
      'F4:2 _:2 F4:1 F4:1 _:2 Ab4:4 _:4',
      '_:2 C5:2 _:2 C5:2 Bb4:2 _:2 F4:4',
      'F4:1 F4:1 F4:2 _:4 Ab4:2 C5:2 _:4',
      'C5:2 _:2 Bb4:2 _:2 Ab4:1 Ab4:1 _:2 F4:4',
      'F4:2 Ab4:2 _:2 C5:2 _:2 Eb5:2 _:4',
    ],
  },
  flavour: ({ section, barInSection, bar, add }) => {
    if (section.intensity >= 2 && barInSection % 2 === 1) add('stab', 14, 2, [65 + ((bar % 4) === 1 ? -4 : 0), 68, 72], 0.5);
    if (section.role === 'break' && barInSection >= 4) {
      for (let s = 0; s < 16; s += barInSection >= 6 ? 2 : 4) add('clap', s, 1, [0], 0.3 + barInSection * 0.05);
    }
  },
};
