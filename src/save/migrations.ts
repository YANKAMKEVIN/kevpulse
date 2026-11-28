/**
 * Migrations de sauvegarde : chaque entrée transforme la version N en N+1.
 * v1 (prototype) : { v: 1, progress: number, best: { [songId]: number }, volume: number }
 * v2 → v3 : ajout de `resetAt` (date du dernier effacement de la progression, 0 si jamais).
 */
type Raw = Record<string, unknown>;

const SONG_ORDER = ['boutique', 'docks', 'opera', 'club', 'tour'];

export const MIGRATIONS: Record<number, (old: Raw) => Raw> = {
  1: (old) => {
    const progress = typeof old.progress === 'number' ? Math.max(0, Math.min(SONG_ORDER.length, Math.floor(old.progress))) : 0;
    const best = (typeof old.best === 'object' && old.best !== null ? old.best : {}) as Record<string, unknown>;
    const records: Record<string, unknown> = {};
    for (const [song, score] of Object.entries(best)) {
      if (typeof score === 'number') records[song] = { normal: { bestScore: score, bestRank: 'C', stars: 1, bestCombo: 0, clears: 1, plays: 1 } };
    }
    return {
      version: 2,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      cleared: SONG_ORDER.slice(0, progress),
      seenIntro: progress > 0,
      seenEnding: false,
      records,
      settings: { musicVolume: old.volume, sfxVolume: old.volume },
      playSeconds: 0,
    };
  },
  2: (old) => ({ ...old, version: 3, resetAt: 0 }),
};

/** Lit la version d'un objet brut (champ `version`, ou `v` pour le prototype). */
export function versionOf(raw: Raw): number {
  if (typeof raw.version === 'number') return raw.version;
  if (typeof raw.v === 'number') return raw.v;
  return 0;
}

export function migrate(raw: Raw, target: number): Raw {
  let cur = raw;
  let v = versionOf(cur);
  if (v > target) throw new Error(`Sauvegarde trop récente (v${v})`);
  while (v < target) {
    const step = MIGRATIONS[v];
    if (!step) throw new Error(`Aucune migration depuis la v${v}`);
    cur = step(cur);
    v = versionOf(cur);
  }
  return cur;
}
