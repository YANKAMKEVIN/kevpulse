import type { Difficulty } from '../chart/types';
import type { Rank } from '../fight/judge';

export const SAVE_VERSION = 4;

export interface SongRecord {
  bestScore: number;
  bestRank: Rank;
  stars: 0 | 1 | 2 | 3;
  bestCombo: number;
  clears: number;
  plays: number;
}

export interface Settings {
  musicVolume: number;
  sfxVolume: number;
  /** Décalage audio/visuel en millisecondes (calibration). */
  offsetMs: number;
  difficulty: Difficulty;
  /** Vitesse de défilement des notes (secondes de prévisualisation). */
  scrollTime: number;
  reducedMotion: boolean;
  showKeys: boolean;
  highContrast: boolean;
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  createdAt: number;
  updatedAt: number;
  /** Moment du dernier « Effacer la progression » (0 : jamais). Sert à la synchronisation entre onglets. */
  resetAt: number;
  /** Chapitres terminés (ids de chanson). */
  cleared: string[];
  seenIntro: boolean;
  seenEnding: boolean;
  /** Premier geste guidé (main fantôme) déjà réussi : le guidage ne revient plus. */
  guideDone: boolean;
  records: Record<string, Partial<Record<Difficulty, SongRecord>>>;
  settings: Settings;
  playSeconds: number;
}

export const DEFAULT_SETTINGS: Settings = {
  musicVolume: 0.85,
  sfxVolume: 0.8,
  offsetMs: 0,
  difficulty: 'normal',
  scrollTime: 1.4,
  reducedMotion: false,
  showKeys: true,
  highContrast: false,
};

export function defaultSave(now = Date.now()): SaveData {
  return {
    version: SAVE_VERSION,
    createdAt: now,
    updatedAt: now,
    resetAt: 0,
    cleared: [],
    seenIntro: false,
    seenEnding: false,
    guideDone: false,
    records: {},
    settings: { ...DEFAULT_SETTINGS },
    playSeconds: 0,
  };
}

const RANKS: readonly Rank[] = ['S', 'A', 'B', 'C', 'D'];
const DIFFS: readonly Difficulty[] = ['facile', 'normal', 'expert'];
const num = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Valide et assainit une sauvegarde (déjà migrée) : toute valeur invalide retombe sur sa valeur par défaut. */
export function sanitize(raw: unknown, knownSongs: readonly string[]): SaveData {
  const base = defaultSave();
  if (!isObj(raw)) return base;
  const s = isObj(raw.settings) ? raw.settings : {};
  const settings: Settings = {
    musicVolume: num(s.musicVolume, 0, 1, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: num(s.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume),
    offsetMs: Math.round(num(s.offsetMs, -300, 300, 0)),
    difficulty: DIFFS.includes(s.difficulty as Difficulty) ? (s.difficulty as Difficulty) : DEFAULT_SETTINGS.difficulty,
    scrollTime: num(s.scrollTime, 0.7, 2.4, DEFAULT_SETTINGS.scrollTime),
    reducedMotion: bool(s.reducedMotion, false),
    showKeys: bool(s.showKeys, true),
    highContrast: bool(s.highContrast, false),
  };
  const records: SaveData['records'] = {};
  if (isObj(raw.records)) {
    for (const [song, perDiff] of Object.entries(raw.records)) {
      if (!knownSongs.includes(song) || !isObj(perDiff)) continue;
      for (const d of DIFFS) {
        const r = perDiff[d];
        if (!isObj(r)) continue;
        const rank = RANKS.includes(r.bestRank as Rank) ? (r.bestRank as Rank) : 'D';
        (records[song] ??= {})[d] = {
          bestScore: Math.round(num(r.bestScore, 0, 1e9, 0)),
          bestRank: rank,
          stars: Math.round(num(r.stars, 0, 3, 0)) as 0 | 1 | 2 | 3,
          bestCombo: Math.round(num(r.bestCombo, 0, 1e6, 0)),
          clears: Math.round(num(r.clears, 0, 1e6, 0)),
          plays: Math.round(num(r.plays, 0, 1e6, 0)),
        };
      }
    }
  }
  const cleared = Array.isArray(raw.cleared) ? [...new Set(raw.cleared.filter((x): x is string => typeof x === 'string' && knownSongs.includes(x)))] : [];
  return {
    version: SAVE_VERSION,
    createdAt: num(raw.createdAt, 0, 1e15, base.createdAt),
    updatedAt: num(raw.updatedAt, 0, 1e15, base.updatedAt),
    resetAt: num(raw.resetAt, 0, 1e15, 0),
    cleared,
    seenIntro: bool(raw.seenIntro, false),
    seenEnding: bool(raw.seenEnding, false),
    guideDone: bool(raw.guideDone, false),
    records,
    settings,
    playSeconds: num(raw.playSeconds, 0, 1e9, 0),
  };
}
