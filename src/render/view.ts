import type { Fight } from '../fight/fight';
import type { Judgement } from '../fight/judge';
import type { TempoMap } from '../music/tempo';
import type { Character } from '../story/cast';

export type HeroPose = 'garde' | 'frappe' | 'parade' | 'touchee' | 'victoire';

export interface Popup {
  text: string;
  sub?: string;
  color: string;
  born: number;
}

/** État visuel d'un combat, piloté par la scène et lu par le rendu. */
export interface FightView {
  t: number;
  dt: number;
  fight: Fight;
  tempo: TempoMap;
  scrollTime: number;
  hero: Character;
  boss: Character;
  background: string;
  heroPose: HeroPose;
  heroPoseAt: number;
  bossHitAt: number;
  playerHitAt: number;
  parryAt: number;
  laneHeld: [boolean, boolean, boolean, boolean];
  laneFlash: [number, number, number, number];
  laneFlashColor: [string, string, string, string];
  popup: Popup | null;
  banner: Popup | null;
  hint: string | null;
  shake: number;
  reducedMotion: boolean;
  highContrast: boolean;
  showKeys: boolean;
  touch: boolean;
  koAt: number;
  feverReadyAt: number;
  lastJudgement: Judgement | null;
}

export const W = 1280;
export const H = 720;
