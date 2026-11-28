import { defaultSave, sanitize, SAVE_VERSION, type SaveData } from './schema';
import { migrate } from './migrations';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const SAVE_KEY = 'kevpulse.save';
export const BACKUP_KEY = 'kevpulse.save.bak';
/** Copie intacte d'une sauvegarde illisible (corrompue ou venue d'une version plus récente), jamais écrasée par le jeu. */
export const QUARANTINE_KEY = 'kevpulse.save.quarantaine';

/** Somme de contrôle FNV-1a du contenu sérialisé, pour détecter une corruption. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

interface Envelope {
  sum: string;
  data: string;
}

export type LoadSource = 'principale' | 'secours' | 'neuve';

/** Mémoire de repli quand le stockage du navigateur est indisponible (navigation privée...). */
export class MemoryStore implements KeyValueStore {
  private readonly map = new Map<string, string>();
  getItem(k: string): string | null { return this.map.get(k) ?? null; }
  setItem(k: string, v: string): void { this.map.set(k, v); }
  removeItem(k: string): void { this.map.delete(k); }
}

export class SaveStore {
  lastSource: LoadSource = 'neuve';
  lastError: string | null = null;

  constructor(private readonly store: KeyValueStore, private readonly knownSongs: readonly string[]) {}

  private read(key: string): SaveData | null {
    let text: string | null;
    try {
      text = this.store.getItem(key);
    } catch {
      return null;
    }
    if (!text) return null;
    try {
      const env = JSON.parse(text) as Partial<Envelope> & Record<string, unknown>;
      let raw: unknown;
      if (typeof env.sum === 'string' && typeof env.data === 'string') {
        if (checksum(env.data) !== env.sum) throw new Error('somme de contrôle invalide');
        raw = JSON.parse(env.data);
      } else raw = env; // ancien format sans enveloppe (prototype v1)
      const migrated = migrate(raw as Record<string, unknown>, SAVE_VERSION);
      return sanitize(migrated, this.knownSongs);
    } catch (e) {
      this.lastError = `${key} : ${(e as Error).message}`;
      return null;
    }
  }

  load(): SaveData {
    const main = this.read(SAVE_KEY);
    if (main) { this.lastSource = 'principale'; return main; }
    this.quarantine();
    const backup = this.read(BACKUP_KEY);
    if (backup) { this.lastSource = 'secours'; return backup; }
    this.lastSource = 'neuve';
    return defaultSave();
  }

  /** Relit la sauvegarde principale, sans toucher à la copie de secours (synchronisation entre onglets). */
  peek(): SaveData | null {
    return this.read(SAVE_KEY);
  }

  /**
   * La prochaine écriture remplacera la sauvegarde principale illisible : on la met d'abord de côté
   * (une sauvegarde d'une version plus récente du jeu ne doit jamais être perdue).
   */
  private quarantine(): void {
    try {
      const text = this.store.getItem(SAVE_KEY);
      if (text && this.store.getItem(QUARANTINE_KEY) !== text) this.store.setItem(QUARANTINE_KEY, text);
    } catch {
      /* stockage indisponible ou plein : rien de plus à faire */
    }
  }

  /** Écrit la sauvegarde ; la précédente version valide devient la copie de secours. */
  save(data: SaveData): boolean {
    const payload = JSON.stringify({ ...data, updatedAt: Date.now() });
    const env: Envelope = { sum: checksum(payload), data: payload };
    try {
      const previous = this.store.getItem(SAVE_KEY);
      if (previous && this.read(SAVE_KEY)) this.store.setItem(BACKUP_KEY, previous);
      this.store.setItem(SAVE_KEY, JSON.stringify(env));
      return true;
    } catch (e) {
      this.lastError = (e as Error).message;
      return false;
    }
  }

  reset(): void {
    try {
      this.store.removeItem(SAVE_KEY);
      this.store.removeItem(BACKUP_KEY);
      this.store.removeItem(QUARANTINE_KEY);
    } catch {
      /* stockage indisponible : rien à effacer */
    }
  }
}
