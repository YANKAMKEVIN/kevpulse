import type { Difficulty } from '../chart/types';
import type { FightStats } from '../fight/fight';
import { starsFor } from '../fight/judge';
import type { SaveData, SongRecord } from '../save/schema';

export const CHAPTERS = ['boutique', 'docks', 'opera', 'club', 'tour'] as const;
export type ChapterId = (typeof CHAPTERS)[number];

export function isUnlocked(save: SaveData, id: ChapterId): boolean {
  const i = CHAPTERS.indexOf(id);
  return i === 0 || save.cleared.includes(CHAPTERS[i - 1] as string);
}

export function nextChapter(save: SaveData): ChapterId | null {
  return CHAPTERS.find((c) => !save.cleared.includes(c)) ?? null;
}

export const totalStars = (save: SaveData): number =>
  Object.values(save.records).reduce((n, per) => n + Math.max(0, ...Object.values(per).map((r) => r?.stars ?? 0)), 0);

/** Enregistre le résultat d'un combat. Renvoie la nouvelle sauvegarde et si c'est un nouveau record. */
export function recordResult(save: SaveData, songId: string, diff: Difficulty, stats: FightStats, won: boolean): { save: SaveData; newBest: boolean } {
  const prev: SongRecord = save.records[songId]?.[diff] ?? { bestScore: 0, bestRank: 'D', stars: 0, bestCombo: 0, clears: 0, plays: 0 };
  const newBest = won && stats.score > prev.bestScore;
  const order = ['D', 'C', 'B', 'A', 'S'];
  const rec: SongRecord = {
    bestScore: won ? Math.max(prev.bestScore, stats.score) : prev.bestScore,
    bestRank: won && order.indexOf(stats.rank) > order.indexOf(prev.bestRank) ? stats.rank : prev.bestRank,
    stars: Math.max(prev.stars, won ? starsFor(stats.rank) : 0) as 0 | 1 | 2 | 3,
    bestCombo: Math.max(prev.bestCombo, stats.maxCombo),
    clears: prev.clears + (won ? 1 : 0),
    plays: prev.plays + 1,
  };
  const cleared = won && !save.cleared.includes(songId) ? [...save.cleared, songId] : save.cleared;
  return {
    save: { ...save, cleared, records: { ...save.records, [songId]: { ...save.records[songId], [diff]: rec } } },
    newBest,
  };
}
