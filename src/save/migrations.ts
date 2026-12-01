/**
 * Migrations de sauvegarde : chaque entrée transforme la version N en N+1.
 * v1 (prototype) : { v: 1, progress: number, best: { [songId]: number }, volume: number }
 * v2 → v3 : ajout de `resetAt` (date du dernier effacement de la progression, 0 si jamais).
 * v3 → v4 : ajout de `guideDone` (premier geste guidé réussi) : vrai pour qui a déjà terminé un combat
 * ou enregistré un résultat, pour ne pas montrer la main fantôme à un joueur qui sait déjà jouer.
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
  3: (old) => {
    const cleared = Array.isArray(old.cleared) && old.cleared.length > 0;
    const played = typeof old.records === 'object' && old.records !== null && Object.keys(old.records).length > 0;
    return { ...old, version: 4, guideDone: cleared || played };
  },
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
