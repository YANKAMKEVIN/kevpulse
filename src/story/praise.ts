import type { FightStats, LossReason } from '../fight/fight';
import type { Rank } from '../fight/judge';

/**
 * Textes de l'écran de résultats : un titre de victoire qui change d'un combat à l'autre, une phrase
 * qui nomme la performance, la raison d'une défaite (avec la règle à retenir) et, en dernier, ce qui
 * attend le joueur. Fonctions pures.
 */
export const WIN_TITLES = [
  'Victoire !',
  'Imparable !',
  'En mesure !',
  'Quel groove !',
  'Ça swingue !',
  'Pile à temps',
  'Show réussi',
] as const;

/** Titre de victoire : choisi par le score, il varie d'un combat à l'autre sans hasard caché. */
export function winTitle(stats: Pick<FightStats, 'score' | 'maxCombo'>): string {
  let k = Math.imul(Math.round(stats.score) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(stats.maxCombo + 1, 0xc2b2ae35);
  k ^= k >>> 15;
  return WIN_TITLES[(k >>> 0) % WIN_TITLES.length] as string;
}

const fr = (n: number): string => n.toLocaleString('fr-FR');
const pct = (a: number): string => `${(a * 100).toFixed(1).replace('.', ',')} %`;
const pl = (n: number, one: string, many: string): string => `${fr(n)} ${n > 1 ? many : one}`;

/** Une phrase qui nomme ce que le joueur vient de faire. */
export function performanceLine(stats: FightStats, bossName: string): string {
  const hits = stats.parfait + stats.super + stats.bien;
  if (stats.rate === 0) return `Aucune note ratée : ${pl(hits, 'coup', 'coups')} sur le temps, ${bossName} n'a rien vu venir.`;
  if (stats.accuracy >= 0.95) return `${pct(stats.accuracy)} de précision et un combo de ${fr(stats.maxCombo)} : du grand art.`;
  if (stats.parfait >= hits / 2) return `${pl(stats.parfait, 'coup parfait', 'coups parfaits')} et un combo de ${fr(stats.maxCombo)} contre ${bossName}.`;
  return `${pl(hits, 'note jouée', 'notes jouées')}, combo de ${fr(stats.maxCombo)} : ${bossName} est à terre.`;
}

/** Défaite : pourquoi, et la règle qui aurait changé l'issue. Court. */
export function defeatLine(reason: LossReason | undefined, bossName: string): string {
  if (reason === 'ko') return 'Trop d\'attaques encaissées : pare chaque note ROSE dans son couloir.';
  return `${bossName} tient encore debout : frappe plus de notes OR, sur le temps, avant le final.`;
}

const NEXT_RANK: Partial<Record<Rank, { rank: Rank; at: number }>> = {
  C: { rank: 'B', at: 0.75 },
  B: { rank: 'A', at: 0.88 },
  A: { rank: 'S', at: 0.95 },
};

/** Ce qui attend le joueur : affiché en dernier. */
export function nextReward(o: { won: boolean; rank: Rank; accuracy: number; nextDistrict: string | null; firstClear: boolean; mode: 'histoire' | 'libre' }): string {
  if (!o.won) return 'Un toucher sur « Réessayer » et le combat repart du début.';
  if (o.firstClear && o.mode === 'histoire') return o.nextDistrict ? `Nouveau quartier débloqué : ${o.nextDistrict}.` : 'Basse-Lumière a retrouvé sa musique.';
  const next = NEXT_RANK[o.rank];
  if (next) {
    const gap = Math.max(0.1, (next.at - o.accuracy) * 100).toFixed(1).replace('.', ',');
    return `Encore ${gap} points de précision pour le rang ${next.rank}.`;
  }
  if (o.rank === 'S') return 'Rang S : les trois étoiles sont à toi. Essaie la difficulté au-dessus.';
  return 'Gagne avec 75 % de précision pour décrocher le rang B.';
}
