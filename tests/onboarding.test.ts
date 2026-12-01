import { describe, expect, it } from 'vitest';
import { afterLines, isGuidedTutorial, startsWithTutorial, TUTORIAL_ID } from '../src/story/onboarding';
import { CHAPTERS, PROLOGUE } from '../src/story/chapters';

const boutique = CHAPTERS[0]!;

describe('premier lancement : la leçon tout de suite', () => {
  it('nouveau joueur : « Jouer » lance la leçon, sans prologue ni carte avant', () => {
    expect(TUTORIAL_ID).toBe(boutique.id);
    expect(startsWithTutorial({ seenIntro: false, cleared: [] })).toBe(true);
    expect(startsWithTutorial({ seenIntro: true, cleared: [] })).toBe(false);
    expect(startsWithTutorial({ seenIntro: false, cleared: ['boutique'] })).toBe(false);
  });
  it('seule la leçon en histoire, avant le premier geste, saute l’introduction musicale', () => {
    expect(isGuidedTutorial('boutique', 'histoire', false)).toBe(true);
    expect(isGuidedTutorial('boutique', 'histoire', true)).toBe(false);
    expect(isGuidedTutorial('boutique', 'libre', false)).toBe(false);
    expect(isGuidedTutorial('docks', 'histoire', false)).toBe(false);
  });
  it('après la leçon jouée d’emblée, le prologue est raconté avant de partir pour les Docks (aucune réplique réécrite)', () => {
    const { lines, tellsPrologue } = afterLines(boutique, false);
    expect(tellsPrologue).toBe(true);
    expect(lines[0]).toBe(boutique.after[0]);
    expect(lines.slice(1, 5)).toEqual(PROLOGUE.slice(0, 4));
    expect(lines.at(-1)).toBe(boutique.after.at(-1));
    for (const l of lines) expect([...PROLOGUE, ...boutique.after]).toContain(l);
  });
  it('prologue déjà vu, ou autre chapitre : les répliques d’après-combat habituelles', () => {
    expect(afterLines(boutique, true)).toEqual({ lines: boutique.after, tellsPrologue: false });
    expect(afterLines(CHAPTERS[1]!, false)).toEqual({ lines: CHAPTERS[1]!.after, tellsPrologue: false });
  });
});
