import type { TempoChange } from './tempo';

export type InstrumentId =
  | 'kick' | 'snare' | 'clap' | 'hat' | 'openhat' | 'rim' | 'crash' | 'riser'
  | 'bass' | 'sub' | 'reese'
  | 'pad' | 'epiano' | 'stab'
  | 'lead' | 'pluck' | 'violin' | 'brass' | 'bell' | 'tick' | 'scratch' | 'saw';

/** Indice de chorégraphie : qui « joue » cette note dans le combat. */
export type Cue = 'hero' | 'boss';

export interface NoteEvent {
  inst: InstrumentId;
  /** Début en secondes (temps de la chanson). */
  time: number;
  /** Durée en secondes. */
  dur: number;
  pitches: number[];
  vel: number;
  bar: number;
  step: number;
  steps: number;
  cue?: Cue;
}

export type Role = 'intro' | 'hero' | 'boss' | 'duel' | 'break' | 'climax' | 'outro';
export type Intensity = 0 | 1 | 2 | 3;

export interface SectionDef {
  name: string;
  bars: number;
  role: Role;
  intensity: Intensity;
}

/** Motifs de batterie : 16 caractères par mesure ('x' = coup, 'X' = accent, '.' = silence). */
export interface DrumPattern {
  kick: string;
  snare?: string;
  clap?: string;
  hat?: string;
  openhat?: string;
  rim?: string;
}

export interface Voice {
  inst: InstrumentId;
  /** Motifs "Note:pas" séparés par des espaces ; "_" = silence ; "D4+F4" = accord. */
  motifs: string[];
  octaveShift?: number;
}

export interface SongDef {
  id: string;
  title: string;
  genre: string;
  tempo: TempoChange[];
  swing?: number;
  /** Battements de silence avant la mesure 0 (laisse le temps au joueur). */
  leadInBeats: number;
  sections: SectionDef[];
  /** Progression d'accords, un accord par mesure, en boucle. Ex. "Dm7@3". */
  progression: string[];
  drums: [DrumPattern, DrumPattern, DrumPattern, DrumPattern];
  bass: { inst: InstrumentId; pattern: string; octave: number };
  pad: { inst: InstrumentId; rhythm?: string };
  hero: Voice;
  boss: Voice;
  /** Couleur sonore libre ajoutée par mesure (percussions spéciales, effets...). */
  flavour?: (ctx: FlavourContext) => void;
}

export interface FlavourContext {
  bar: number;
  barInSection: number;
  section: SectionDef;
  add: (inst: InstrumentId, step: number, steps: number, pitches: number[], vel: number) => void;
}
