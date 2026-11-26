import { boutique } from './boutique';
import { docks } from './docks';
import { opera } from './opera';
import { club } from './club';
import { tour } from './tour';
import type { SongDef } from '../song';

export const SONGS: readonly SongDef[] = [boutique, docks, opera, club, tour];
export type SongId = 'boutique' | 'docks' | 'opera' | 'club' | 'tour';

export function songById(id: string): SongDef {
  const s = SONGS.find((x) => x.id === id);
  if (!s) throw new Error(`Chanson inconnue : ${id}`);
  return s;
}
