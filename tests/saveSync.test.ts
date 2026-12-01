import { describe, expect, it } from 'vitest';
import { mergeSaves } from '../src/save/merge';
import { migrate } from '../src/save/migrations';
import { defaultSave, sanitize, SAVE_VERSION, type SaveData } from '../src/save/schema';
import { MemoryStore, SAVE_KEY, SaveStore, checksum } from '../src/save/storage';
import { CHAPTERS, recordResult } from '../src/story/progress';
import type { FightStats } from '../src/fight/fight';

const SONGS = [...CHAPTERS];
const stats = (over: Partial<FightStats> = {}): FightStats => ({
  parfait: 10, super: 0, bien: 0, rate: 0, maxCombo: 10, score: 5000, accuracy: 1, rank: 'S', ...over,
});
const win = (s: SaveData, song: string, over: Partial<FightStats> = {}, diff: 'facile' | 'normal' | 'expert' = 'normal') =>
  recordResult(s, song, diff, stats(over), true).save;

describe('synchronisation de la sauvegarde entre onglets', () => {
  it('réunit les chapitres terminés des deux onglets', () => {
    const a = win(defaultSave(1), 'boutique');
    const b = win(win(defaultSave(2), 'boutique'), 'docks');
    expect(mergeSaves(a, b).cleared.sort()).toEqual(['boutique', 'docks']);
    expect(mergeSaves(b, a).cleared.sort()).toEqual(['boutique', 'docks']);
  });

  it('garde le meilleur record de chaque côté, champ par champ', () => {
    const a = win(defaultSave(), 'opera', { score: 9000, rank: 'A', maxCombo: 40 });
    const b = win(win(defaultSave(), 'opera', { score: 7000, rank: 'S', maxCombo: 80 }), 'opera', { score: 100, rank: 'D' });
    const m = mergeSaves(a, b).records.opera?.normal;
    expect(m).toMatchObject({ bestScore: 9000, bestRank: 'S', stars: 3, bestCombo: 80, plays: 2, clears: 2 });
  });

  it('conserve les records présents d\'un seul côté (autre morceau, autre difficulté)', () => {
    const a = win(defaultSave(), 'club', {}, 'expert');
    const b = win(defaultSave(), 'tour', {}, 'facile');
    const m = mergeSaves(a, b);
    expect(m.records.club?.expert?.bestScore).toBe(5000);
    expect(m.records.tour?.facile?.bestScore).toBe(5000);
    expect(m.records.club?.facile).toBeUndefined();
  });

  it('prend les réglages de la sauvegarde écrite le plus récemment', () => {
    const a = { ...defaultSave(), updatedAt: 100, settings: { ...defaultSave().settings, offsetMs: -40 } };
    const b = { ...defaultSave(), updatedAt: 200, settings: { ...defaultSave().settings, offsetMs: 25 } };
    expect(mergeSaves(a, b).settings.offsetMs).toBe(25);
    expect(mergeSaves(b, a).settings.offsetMs).toBe(25);
    expect(mergeSaves(a, b).updatedAt).toBe(200);
  });

  it('booléens et temps de jeu ne reculent jamais', () => {
    const a = { ...defaultSave(5), seenIntro: true, playSeconds: 300 };
    const b = { ...defaultSave(3), seenEnding: true, playSeconds: 120 };
    const m = mergeSaves(a, b);
    expect(m).toMatchObject({ seenIntro: true, seenEnding: true, playSeconds: 300, createdAt: 3 });
  });

  it('un effacement volontaire plus récent l\'emporte : l\'autre onglet ne ressuscite pas la progression', () => {
    const old = win(win(defaultSave(), 'boutique'), 'docks');
    const wiped = { ...defaultSave(), resetAt: 5000, updatedAt: 5000 };
    expect(mergeSaves(old, wiped)).toBe(wiped);
    expect(mergeSaves(wiped, old)).toBe(wiped);
    // la progression faite après l'effacement, elle, se fusionne normalement
    const after = win(wiped, 'boutique');
    expect(mergeSaves(after, wiped).cleared).toEqual(['boutique']);
  });

  it('la fusion est idempotente', () => {
    const a = win(win(defaultSave(), 'boutique', { score: 4000 }), 'docks');
    const m = mergeSaves(a, a);
    expect(mergeSaves(m, a)).toEqual(m);
    expect(m.cleared).toEqual(a.cleared);
  });

  it('scénario complet : l\'onglet resté ouvert n\'écrase pas la progression de l\'autre', () => {
    const mem = new MemoryStore();
    const tabA = new SaveStore(mem, SONGS);
    const tabB = new SaveStore(mem, SONGS);
    let dataA = tabA.load();
    let dataB = tabB.load();
    // A termine deux chapitres
    dataA = win(win(dataA, 'boutique'), 'docks');
    tabA.save(dataA);
    // B (ouvert avant, donc périmé) change un réglage, comme le fait Game.update
    const disk = tabB.peek();
    expect(disk?.cleared).toEqual(['boutique', 'docks']);
    dataB = { ...mergeSaves(dataB, disk as SaveData), updatedAt: Date.now() };
    dataB = { ...dataB, settings: { ...dataB.settings, musicVolume: 0.2 } };
    tabB.save(dataB);
    const reloaded = new SaveStore(mem, SONGS).load();
    expect(reloaded.cleared).toEqual(['boutique', 'docks']);
    expect(reloaded.settings.musicVolume).toBe(0.2);
  });

  it('peek ne touche ni à la copie de secours ni à la provenance de la sauvegarde', () => {
    const mem = new MemoryStore();
    const store = new SaveStore(mem, SONGS);
    expect(store.peek()).toBeNull();
    store.load();
    mem.setItem(SAVE_KEY, '{pas du json');
    expect(store.peek()).toBeNull();
    expect(store.lastSource).toBe('neuve');
  });
});

describe('format de sauvegarde v3 (puis v4)', () => {
  it('migre une sauvegarde v2 en ajoutant resetAt = 0, sans rien perdre', () => {
    const v2 = { version: 2, createdAt: 1, updatedAt: 2, cleared: ['boutique'], seenIntro: true, seenEnding: false, records: {}, settings: { offsetMs: 30 }, playSeconds: 12 };
    const s = sanitize(migrate(v2, SAVE_VERSION), SONGS);
    expect(SAVE_VERSION).toBe(4);
    expect(s).toMatchObject({ version: 4, resetAt: 0, guideDone: true, cleared: ['boutique'], seenIntro: true, playSeconds: 12 });
    expect(s.settings.offsetMs).toBe(30);
  });
  it('une sauvegarde v2 enregistrée est relue et réécrite au format courant (v4)', () => {
    const mem = new MemoryStore();
    const payload = JSON.stringify({ version: 2, createdAt: 1, updatedAt: 1, cleared: ['boutique', 'docks'], seenIntro: true, seenEnding: false, records: {}, settings: {}, playSeconds: 0 });
    mem.setItem(SAVE_KEY, JSON.stringify({ sum: checksum(payload), data: payload }));
    const store = new SaveStore(mem, SONGS);
    const s = store.load();
    expect(store.lastSource).toBe('principale');
    expect(s.cleared).toEqual(['boutique', 'docks']);
    store.save(s);
    expect(JSON.parse(JSON.parse(mem.getItem(SAVE_KEY) as string).data).version).toBe(4);
  });
  it('resetAt invalide retombe à 0', () => {
    expect(sanitize({ resetAt: 'hier' }, SONGS).resetAt).toBe(0);
    expect(sanitize({ resetAt: -5 }, SONGS).resetAt).toBe(0);
  });
});
