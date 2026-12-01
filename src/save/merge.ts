import type { Difficulty } from '../chart/types';
import type { Rank } from '../fight/judge';
import type { SaveData, SongRecord } from './schema';

const RANK_ORDER: readonly Rank[] = ['D', 'C', 'B', 'A', 'S'];
const DIFFS: readonly Difficulty[] = ['facile', 'normal', 'expert'];

function mergeRecord(a: SongRecord | undefined, b: SongRecord | undefined): SongRecord | undefined {
  if (!a) return b;
  if (!b) return a;
  return {
    bestScore: Math.max(a.bestScore, b.bestScore),
    bestRank: RANK_ORDER.indexOf(b.bestRank) > RANK_ORDER.indexOf(a.bestRank) ? b.bestRank : a.bestRank,
    stars: Math.max(a.stars, b.stars) as SongRecord['stars'],
    bestCombo: Math.max(a.bestCombo, b.bestCombo),
    clears: Math.max(a.clears, b.clears),
    plays: Math.max(a.plays, b.plays),
  };
}

/**
 * Fusionne deux sauvegardes du même joueur (deux onglets ouverts en même temps) sans jamais
 * perdre de progression : chapitres terminés réunis, meilleurs records gardés, compteurs au maximum.
 * Les réglages viennent de la sauvegarde écrite le plus récemment.
 * Exception : si l'une des deux a été effacée volontairement après l'autre (`resetAt` plus récent),
 * c'est elle qui l'emporte entièrement, pour qu'un effacement ne soit pas annulé par l'autre onglet.
 * Fonction pure, commutative pour la progression.
 */
export function mergeSaves(a: SaveData, b: SaveData): SaveData {
  if (a.resetAt !== b.resetAt) return a.resetAt > b.resetAt ? a : b;
  const newer = b.updatedAt > a.updatedAt ? b : a;
  const records: SaveData['records'] = {};
  for (const song of new Set([...Object.keys(a.records), ...Object.keys(b.records)])) {
    const per: Partial<Record<Difficulty, SongRecord>> = {};
    for (const d of DIFFS) {
      const r = mergeRecord(a.records[song]?.[d], b.records[song]?.[d]);
      if (r) per[d] = r;
    }
    records[song] = per;
  }
  return {
    version: a.version,
    createdAt: Math.min(a.createdAt, b.createdAt),
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
    resetAt: a.resetAt,
    cleared: [...new Set([...a.cleared, ...b.cleared])],
    seenIntro: a.seenIntro || b.seenIntro,
    seenEnding: a.seenEnding || b.seenEnding,
    guideDone: a.guideDone || b.guideDone,
    records,
    settings: { ...newer.settings },
    playSeconds: Math.max(a.playSeconds, b.playSeconds),
  };
}
