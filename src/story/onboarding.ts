import type { SaveData } from '../save/schema';
import { PROLOGUE, type Chapter, type Line } from './chapters';

/**
 * Premier lancement : le premier chapitre (la leçon de Bobine) sert de tutoriel et se joue dès le
 * premier toucher sur « Jouer », sans dialogue ni carte avant. Les règles s'apprennent en jouant
 * (aides du combat et main fantôme). Le prologue n'est pas perdu : il est raconté juste après la
 * leçon, avant de partir pour les Docks.
 */
export const TUTORIAL_ID = 'boutique';

/** Nouveau joueur : ni prologue vu, ni chapitre terminé. « Jouer » lance directement la leçon. */
export function startsWithTutorial(save: Pick<SaveData, 'seenIntro' | 'cleared'>): boolean {
  return !save.seenIntro && save.cleared.length === 0;
}

/** Le combat qui saute l'introduction musicale : la leçon, en histoire, tant que le premier geste n'est pas fait. */
export function isGuidedTutorial(chapterId: string, mode: 'histoire' | 'libre', guideDone: boolean): boolean {
  return !guideDone && mode === 'histoire' && chapterId === TUTORIAL_ID;
}

/**
 * Répliques d'après-combat. Après la leçon jouée d'emblée (prologue pas encore vu), Mama félicite,
 * raconte la ville sans musique, puis Kaïa part pour les Docks. La réplique « D'abord, la leçon »
 * du prologue est omise : la leçon vient d'avoir lieu.
 */
export function afterLines(chapter: Pick<Chapter, 'id' | 'after'>, seenIntro: boolean): { lines: Line[]; tellsPrologue: boolean } {
  if (chapter.id !== TUTORIAL_ID || seenIntro) return { lines: chapter.after, tellsPrologue: false };
  const [first, ...rest] = chapter.after;
  return { lines: [...(first ? [first] : []), ...PROLOGUE.slice(0, 4), ...rest], tellsPrologue: true };
}
