import type { NoteState } from './fight';

/**
 * Premier geste guidé : tant que le joueur n'a jamais touché une note, une main fantôme désigne le
 * couloir de la prochaine note et le reste s'assombrit. Le guidage s'arrête au premier coup réussi
 * (drapeau `guideDone` de la sauvegarde) et ne revient plus.
 *
 * Fonctions pures et sans allocation : elles sont appelées à chaque image pendant le combat.
 */

/** Avance (s) à partir de laquelle la main « tape » : la note arrive sur la ligne. */
export const GUIDE_NOW = 0.45;

/** Avance (s) laissée avant la première note quand le combat guidé saute l'introduction musicale. */
export const GUIDE_LEAD_IN = 3;

/** Indice de la prochaine note à jouer (pas encore jugée, pas encore passée), ou -1. */
export function guideIndex(notes: readonly NoteState[], t: number, done: boolean): number {
  if (done) return -1;
  for (let i = 0; i < notes.length; i++) {
    const s = notes[i] as NoteState;
    if (s.result === null && s.note.time > t - 0.2) return i;
  }
  return -1;
}

/** Couloir à désigner (0 à 3), ou -1 quand il n'y a rien à montrer. */
export function guideLane(notes: readonly NoteState[], t: number, done: boolean): number {
  const i = guideIndex(notes, t, done);
  return i < 0 ? -1 : (notes[i] as NoteState).note.lane;
}

/** Vrai quand la note désignée arrive sur la ligne : c'est le moment de toucher. */
export function guideNow(notes: readonly NoteState[], t: number, done: boolean): boolean {
  const i = guideIndex(notes, t, done);
  return i >= 0 && Math.abs((notes[i] as NoteState).note.time - t) <= GUIDE_NOW;
}

/**
 * Moment de la chanson où démarre le combat guidé : l'introduction musicale est sautée pour que la
 * première note arrive en quelques secondes (sinon 13 s d'attente sur le premier morceau).
 */
export function guidedStart(firstNote: number, done: boolean): number {
  if (done || !Number.isFinite(firstNote)) return 0;
  return Math.max(0, firstNote - GUIDE_LEAD_IN);
}

/** Main fantôme (index pointé vers le haut), dessinée dans une boîte de 64 × 64. */
export const HAND_PATH =
  'M24 30V12a5 5 0 0110 0v14l12.6 3.2A6 6 0 0151 35.6L49 50a8 8 0 01-8 7H30.5a8 8 0 01-6.4-3.2L13.6 39.7a4.4 4.4 0 016.8-5.5L24 38z';
