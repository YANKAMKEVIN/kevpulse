import { describe, expect, it } from 'vitest';
import type { FightStats } from '../src/fight/fight';
import { defeatLine, nextReward, performanceLine, winTitle, WIN_TITLES } from '../src/story/praise';

const stats = (o: Partial<FightStats> = {}): FightStats => ({ parfait: 120, super: 30, bien: 10, rate: 4, maxCombo: 88, score: 182_450, accuracy: 0.912, rank: 'A', ...o });

describe('écran de résultats : titres et phrases', () => {
  it('6 à 8 titres de victoire, tous différents, qui varient d’un combat à l’autre', () => {
    expect(WIN_TITLES.length).toBeGreaterThanOrEqual(6);
    expect(WIN_TITLES.length).toBeLessThanOrEqual(8);
    expect(new Set(WIN_TITLES).size).toBe(WIN_TITLES.length);
    const seen = new Set(Array.from({ length: 40 }, (_, i) => winTitle({ score: 100_000 + i * 1_337, maxCombo: i })));
    expect(seen.size).toBeGreaterThanOrEqual(5);
    expect(winTitle({ score: 5, maxCombo: 2 })).toBe(winTitle({ score: 5, maxCombo: 2 }));
  });
  it('la phrase nomme la performance', () => {
    expect(performanceLine(stats({ rate: 0 }), 'Bobine')).toBe('Aucune note ratée : 160 coups sur le temps, Bobine n\'a rien vu venir.');
    expect(performanceLine(stats({ accuracy: 0.974 }), 'Bobine')).toMatch(/^97,4 % de précision et un combo de 88/);
    expect(performanceLine(stats(), 'Gros Bourdon')).toBe('120 coups parfaits et un combo de 88 contre Gros Bourdon.');
    expect(performanceLine(stats({ parfait: 10, super: 40, bien: 40 }), 'DJ Vortex')).toBe('90 notes jouées, combo de 88 : DJ Vortex est à terre.');
  });
  it('la défaite dit pourquoi et la règle à retenir', () => {
    expect(defeatLine('ko', 'Bobine')).toMatch(/pare chaque note ROSE/);
    expect(defeatLine('temps', 'Bobine')).toMatch(/^Bobine tient encore debout : frappe plus de notes OR/);
  });
  it('ce qui attend le joueur, affiché en dernier', () => {
    const base = { won: true, rank: 'A' as const, accuracy: 0.912, nextDistrict: 'Les Docks', firstClear: true, mode: 'histoire' as const };
    expect(nextReward(base)).toBe('Nouveau quartier débloqué : Les Docks.');
    expect(nextReward({ ...base, nextDistrict: null })).toBe('Basse-Lumière a retrouvé sa musique.');
    expect(nextReward({ ...base, firstClear: false })).toBe('Encore 3,8 points de précision pour le rang S.');
    expect(nextReward({ ...base, mode: 'libre' })).toMatch(/rang S/);
    expect(nextReward({ ...base, firstClear: false, rank: 'S', accuracy: 0.99 })).toMatch(/trois étoiles/);
    expect(nextReward({ ...base, won: false, rank: 'D' })).toMatch(/Réessayer/);
    expect(nextReward({ ...base, firstClear: false, rank: 'D' })).toMatch(/rang B/);
  });
});
