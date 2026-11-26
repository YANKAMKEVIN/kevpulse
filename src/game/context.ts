import type { AudioEngine } from '../audio/engine';
import type { Assets } from '../render/assets';
import type { Input } from '../input/input';
import type { SaveData } from '../save/schema';
import type { Params } from './params';
import type { Difficulty } from '../chart/types';
import type { FightOutcome } from './fightScene';
import type { Line } from '../story/chapters';

export interface Router {
  title(): void;
  map(focus?: string): void;
  dialogue(lines: Line[], onDone: () => void, background?: string): void;
  fight(chapterId: string, mode: 'histoire' | 'libre', difficulty: Difficulty): void;
  results(outcome: FightOutcome): void;
  settings(back: () => void): void;
  calibration(back: () => void): void;
  freePlay(): void;
  ending(): void;
  credits(): void;
}

export interface GameContext {
  audio: AudioEngine;
  assets: Assets;
  input: Input;
  params: Params;
  canvas: HTMLCanvasElement;
  ui: HTMLElement;
  go: Router;
  readonly save: SaveData;
  update(mutator: (s: SaveData) => SaveData): void;
  /** Remplace l'écran courant (avec transition). */
  show(screen: HTMLElement): void;
  sfx(id: Parameters<AudioEngine['playSfx']>[0]): void;
  isTouch: boolean;
}
