export type Lane = 0 | 1 | 2 | 3;
export const LANES: readonly Lane[] = [0, 1, 2, 3];
export type NoteKind = 'strike' | 'guard' | 'hold';
export type Difficulty = 'facile' | 'normal' | 'expert';
export const DIFFICULTIES: readonly Difficulty[] = ['facile', 'normal', 'expert'];

export interface ChartNote {
  id: number;
  time: number;
  lane: Lane;
  kind: NoteKind;
  /** Fin d'une note tenue. */
  end?: number;
}

export interface Chart {
  songId: string;
  difficulty: Difficulty;
  notes: ChartNote[];
  /** Fin de la musique (s). */
  duration: number;
  /** Le boss ne peut pas tomber avant ce temps (début du final) : le coup de grâce tombe toujours dans l'apothéose. */
  koFrom: number;
}
