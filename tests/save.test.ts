import { describe, expect, it } from 'vitest';
import { BACKUP_KEY, checksum, MemoryStore, SAVE_KEY, SaveStore, type KeyValueStore } from '../src/save/storage';
import { defaultSave, sanitize, SAVE_VERSION } from '../src/save/schema';
import { migrate, versionOf } from '../src/save/migrations';
import { CHAPTERS, isUnlocked, nextChapter, recordResult, totalStars } from '../src/story/progress';
import type { FightStats } from '../src/fight/fight';

const SONGS = [...CHAPTERS];
const stats = (over: Partial<FightStats> = {}): FightStats => ({
  parfait: 10, super: 0, bien: 0, rate: 0, maxCombo: 10, score: 5000, accuracy: 1, rank: 'S', ...over,
});

describe('sauvegarde', () => {
  it('fait un aller-retour complet', () => {
    const store = new SaveStore(new MemoryStore(), SONGS);
    const s = defaultSave();
    s.cleared = ['boutique'];
    s.settings.offsetMs = 42;
    expect(store.save(s)).toBe(true);
    const back = store.load();
    expect(store.lastSource).toBe('principale');
    expect(back.cleared).toEqual(['boutique']);
    expect(back.settings.offsetMs).toBe(42);
  });
  it('démarre une partie neuve sans sauvegarde', () => {
    const store = new SaveStore(new MemoryStore(), SONGS);
    expect(store.load().version).toBe(SAVE_VERSION);
    expect(store.lastSource).toBe('neuve');
  });
  it('se rabat sur la copie de secours si la principale est corrompue', () => {
    const mem = new MemoryStore();
    const store = new SaveStore(mem, SONGS);
    const s = defaultSave();
    s.cleared = ['boutique'];
    store.save(s);
    s.cleared = ['boutique', 'docks'];
    store.save(s);
    expect(mem.getItem(BACKUP_KEY)).not.toBeNull();
    mem.setItem(SAVE_KEY, mem.getItem(SAVE_KEY)!.replace('docks', 'dXcks'));
    const back = store.load();
    expect(store.lastSource).toBe('secours');
    expect(store.lastError).toMatch(/somme de contrôle/);
    expect(back.cleared).toEqual(['boutique']);
  });
  it('survit à du JSON illisible et à un stockage qui plante', () => {
    const mem = new MemoryStore();
    mem.setItem(SAVE_KEY, '{oups');
    expect(new SaveStore(mem, SONGS).load().cleared).toEqual([]);
    const broken: KeyValueStore = {
      getItem: () => { throw new Error('refusé'); },
      setItem: () => { throw new Error('plein'); },
      removeItem: () => { throw new Error('refusé'); },
    };
    const store = new SaveStore(broken, SONGS);
    expect(store.load().version).toBe(SAVE_VERSION);
    expect(store.save(defaultSave())).toBe(false);
    expect(store.lastError).toBeTruthy();
    expect(() => store.reset()).not.toThrow();
  });
  it('efface tout au reset', () => {
    const mem = new MemoryStore();
    const store = new SaveStore(mem, SONGS);
    store.save(defaultSave());
    store.save(defaultSave());
    store.reset();
    expect(mem.getItem(SAVE_KEY)).toBeNull();
    expect(mem.getItem(BACKUP_KEY)).toBeNull();
  });
  it('migre une sauvegarde de prototype v1', () => {
    const mem = new MemoryStore();
    mem.setItem(SAVE_KEY, JSON.stringify({ v: 1, progress: 2, best: { docks: 12345, inconnu: 3 }, volume: 0.5 }));
    const store = new SaveStore(mem, SONGS);
    const s = store.load();
    expect(s.cleared).toEqual(['boutique', 'docks']);
    expect(s.records.docks?.normal?.bestScore).toBe(12345);
    expect(s.records).not.toHaveProperty('inconnu');
    expect(s.settings.musicVolume).toBe(0.5);
    expect(s.seenIntro).toBe(true);
  });
  it('refuse une sauvegarde venue du futur et une version inconnue', () => {
    expect(() => migrate({ version: 99 }, SAVE_VERSION)).toThrow(/récente/);
    expect(() => migrate({}, SAVE_VERSION)).toThrow(/v0/);
    expect(versionOf({ v: 1 })).toBe(1);
  });
  it('assainit les valeurs aberrantes', () => {
    const s = sanitize({
      settings: { musicVolume: 7, offsetMs: -9000, difficulty: 'cauchemar', scrollTime: 'vite', reducedMotion: 'oui' },
      cleared: ['boutique', 'boutique', 42, 'pirate'],
      records: { docks: { normal: { bestScore: -5, bestRank: 'Z', stars: 9 }, expert: 'nope' }, pirate: {} },
    }, SONGS);
    expect(s.settings.musicVolume).toBe(1);
    expect(s.settings.offsetMs).toBe(-300);
    expect(s.settings.difficulty).toBe('normal');
    expect(s.settings.scrollTime).toBe(1.4);
    expect(s.settings.reducedMotion).toBe(false);
    expect(s.cleared).toEqual(['boutique']);
    expect(s.records.docks?.normal).toMatchObject({ bestScore: 0, bestRank: 'D', stars: 3 });
    expect(s.records.docks?.expert).toBeUndefined();
    expect(sanitize(null, SONGS).cleared).toEqual([]);
    expect(sanitize('texte', SONGS).version).toBe(SAVE_VERSION);
  });
  it('la somme de contrôle détecte un changement', () => {
    expect(checksum('abc')).not.toBe(checksum('abd'));
    expect(checksum('abc')).toHaveLength(8);
  });
});

describe('progression', () => {
  it('débloque les chapitres dans l\'ordre', () => {
    const s = defaultSave();
    expect(isUnlocked(s, 'boutique')).toBe(true);
    expect(isUnlocked(s, 'docks')).toBe(false);
    expect(nextChapter(s)).toBe('boutique');
    s.cleared = [...CHAPTERS];
    expect(nextChapter(s)).toBeNull();
    expect(isUnlocked(s, 'tour')).toBe(true);
  });
  it('enregistre victoires, records et étoiles', () => {
    let s = defaultSave();
    const r1 = recordResult(s, 'docks', 'normal', stats({ rank: 'B', score: 1000 }), true);
    expect(r1.newBest).toBe(true);
    s = r1.save;
    expect(s.cleared).toEqual(['docks']);
    expect(s.records.docks?.normal?.stars).toBe(1);
    const r2 = recordResult(s, 'docks', 'normal', stats({ rank: 'S', score: 900 }), true);
    expect(r2.newBest).toBe(false);
    expect(r2.save.records.docks?.normal).toMatchObject({ bestScore: 1000, bestRank: 'S', stars: 3, clears: 2, plays: 2 });
    expect(r2.save.cleared).toEqual(['docks']);
    const r3 = recordResult(r2.save, 'docks', 'normal', stats({ rank: 'D', score: 99999 }), false);
    expect(r3.save.records.docks?.normal?.bestScore).toBe(1000);
    expect(r3.save.records.docks?.normal?.plays).toBe(3);
    expect(totalStars(r3.save)).toBe(3);
  });
});
