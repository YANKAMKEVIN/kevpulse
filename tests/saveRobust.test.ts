import { describe, expect, it } from 'vitest';
import { BACKUP_KEY, MemoryStore, QUARANTINE_KEY, SAVE_KEY, SaveStore, checksum, type KeyValueStore } from '../src/save/storage';
import { defaultSave, sanitize } from '../src/save/schema';
import { CHAPTERS, recordResult } from '../src/story/progress';
import type { FightStats } from '../src/fight/fight';

const SONGS = [...CHAPTERS];
const stats = (over: Partial<FightStats> = {}): FightStats => ({
  parfait: 10, super: 0, bien: 0, rate: 0, maxCombo: 10, score: 5000, accuracy: 1, rank: 'S', ...over,
});
const envelope = (data: unknown): string => {
  const payload = JSON.stringify(data);
  return JSON.stringify({ sum: checksum(payload), data: payload });
};

describe('sauvegarde robuste : scores, calibration, réglages', () => {
  it('scores, calibration et réglages survivent à un rechargement', () => {
    const mem = new MemoryStore();
    const store = new SaveStore(mem, SONGS);
    let s = defaultSave();
    s = recordResult(s, 'docks', 'expert', stats({ score: 123456, maxCombo: 321 }), true).save;
    s = { ...s, settings: { ...s.settings, offsetMs: -35, scrollTime: 1.9, musicVolume: 0.3, highContrast: true, difficulty: 'expert' } };
    expect(store.save(s)).toBe(true);
    const back = new SaveStore(mem, SONGS).load();
    expect(back.records.docks?.expert).toMatchObject({ bestScore: 123456, bestCombo: 321, stars: 3, bestRank: 'S', clears: 1, plays: 1 });
    expect(back.settings).toMatchObject({ offsetMs: -35, scrollTime: 1.9, musicVolume: 0.3, highContrast: true, difficulty: 'expert' });
  });
  it('une défaite ne fait pas baisser un record', () => {
    let s = recordResult(defaultSave(), 'boutique', 'normal', stats({ score: 9000 }), true).save;
    s = recordResult(s, 'boutique', 'normal', stats({ score: 100, rank: 'D', maxCombo: 2 }), false).save;
    expect(s.records.boutique?.normal).toMatchObject({ bestScore: 9000, stars: 3, bestRank: 'S', bestCombo: 10, plays: 2, clears: 1 });
  });
  it('assainit une calibration ou des volumes non finis', () => {
    const s = sanitize({ settings: { offsetMs: Number.NaN, musicVolume: Infinity, sfxVolume: '0.5', scrollTime: -1 } }, SONGS);
    expect(s.settings.offsetMs).toBe(0);
    expect(s.settings.musicVolume).toBe(0.85);
    expect(s.settings.sfxVolume).toBe(0.8);
    expect(s.settings.scrollTime).toBe(0.7);
    expect(sanitize({ settings: { offsetMs: 12.6 } }, SONGS).settings.offsetMs).toBe(13);
    expect(sanitize({ settings: { offsetMs: -9999 } }, SONGS).settings.offsetMs).toBe(-300);
  });
  it('garde de côté une sauvegarde venue d\'une version plus récente au lieu de l\'écraser', () => {
    const mem = new MemoryStore();
    const future = envelope({ version: 99, cleared: ['boutique', 'docks', 'opera'], nouveauChamp: true });
    mem.setItem(SAVE_KEY, future);
    const store = new SaveStore(mem, SONGS);
    const s = store.load();
    expect(store.lastSource).toBe('neuve');
    expect(store.lastError).toMatch(/récente/);
    expect(s.cleared).toEqual([]);
    store.save(s);
    expect(mem.getItem(QUARANTINE_KEY)).toBe(future);
    expect(mem.getItem(SAVE_KEY)).not.toBe(future);
  });
  it('garde de côté une sauvegarde corrompue, même quand la copie de secours prend le relais', () => {
    const mem = new MemoryStore();
    const store = new SaveStore(mem, SONGS);
    store.save({ ...defaultSave(), cleared: ['boutique'] });
    store.save({ ...defaultSave(), cleared: ['boutique', 'docks'] });
    mem.setItem(SAVE_KEY, '{"sum":"deadbeef","data":"{}"}');
    expect(store.load().cleared).toEqual(['boutique']);
    expect(store.lastSource).toBe('secours');
    expect(mem.getItem(QUARANTINE_KEY)).toBe('{"sum":"deadbeef","data":"{}"}');
    // relire la même sauvegarde illisible ne réécrit pas la quarantaine
    store.load();
    expect(mem.getItem(QUARANTINE_KEY)).toBe('{"sum":"deadbeef","data":"{}"}');
  });
  it('un stockage plein à l\'écriture garde la sauvegarde précédente lisible', () => {
    const mem = new MemoryStore();
    const store = new SaveStore(mem, SONGS);
    store.save({ ...defaultSave(), cleared: ['boutique'] });
    let full = false;
    const flaky: KeyValueStore = {
      getItem: (k) => mem.getItem(k),
      setItem: (k, v) => { if (full && k === SAVE_KEY) throw new Error('QuotaExceededError'); mem.setItem(k, v); },
      removeItem: (k) => mem.removeItem(k),
    };
    const s2 = new SaveStore(flaky, SONGS);
    full = true;
    expect(s2.save({ ...defaultSave(), cleared: ['boutique', 'docks'] })).toBe(false);
    expect(s2.lastError).toMatch(/Quota/);
    expect(new SaveStore(mem, SONGS).load().cleared).toEqual(['boutique']);
    expect(mem.getItem(BACKUP_KEY)).not.toBeNull();
  });
  it('le reset efface aussi la quarantaine', () => {
    const mem = new MemoryStore();
    mem.setItem(QUARANTINE_KEY, 'x');
    new SaveStore(mem, SONGS).reset();
    expect(mem.getItem(QUARANTINE_KEY)).toBeNull();
  });
  it('ignore des records de morceaux inconnus et des chapitres en double', () => {
    const s = sanitize({ cleared: ['boutique', 'boutique', 'fantome', 3], records: { fantome: { normal: { bestScore: 1 } }, docks: { normal: { bestScore: -5, stars: 7, bestRank: 'Z' } } } }, SONGS);
    expect(s.cleared).toEqual(['boutique']);
    expect(s.records).not.toHaveProperty('fantome');
    expect(s.records.docks?.normal).toMatchObject({ bestScore: 0, stars: 3, bestRank: 'D' });
  });
});
