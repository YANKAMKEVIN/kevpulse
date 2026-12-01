import { describe, expect, it } from 'vitest';
import { migrate } from '../src/save/migrations';
import { mergeSaves } from '../src/save/merge';
import { defaultSave, sanitize, SAVE_VERSION } from '../src/save/schema';
import { MemoryStore, SaveStore, SAVE_KEY } from '../src/save/storage';
import { CHAPTERS } from '../src/story/progress';

const SONGS = CHAPTERS;
const v3 = (extra: Record<string, unknown> = {}) => ({ version: 3, createdAt: 1, updatedAt: 2, resetAt: 0, cleared: [], seenIntro: false, seenEnding: false, records: {}, settings: {}, playSeconds: 0, ...extra });

describe('format de sauvegarde v4 : premier geste guidé', () => {
  it('une partie neuve attend encore son premier geste guidé', () => {
    expect(SAVE_VERSION).toBe(4);
    expect(defaultSave().guideDone).toBe(false);
  });
  it('v3 → v4 : un nouveau joueur garde la main fantôme', () => {
    const s = sanitize(migrate(v3(), SAVE_VERSION), SONGS);
    expect(s).toMatchObject({ version: 4, guideDone: false });
  });
  it('v3 → v4 : qui a déjà terminé un chapitre ou joué un combat ne la revoit pas', () => {
    expect(sanitize(migrate(v3({ cleared: ['boutique'] }), SAVE_VERSION), SONGS).guideDone).toBe(true);
    const played = v3({ records: { boutique: { normal: { bestScore: 0, bestRank: 'D', stars: 0, bestCombo: 3, clears: 0, plays: 1 } } } });
    expect(sanitize(migrate(played, SAVE_VERSION), SONGS).guideDone).toBe(true);
  });
  it('valeur invalide : retombe sur faux', () => {
    expect(sanitize({ guideDone: 'oui' }, SONGS).guideDone).toBe(false);
  });
  it('deux onglets : un premier geste réussi dans l’un vaut pour l’autre', () => {
    const a = { ...defaultSave(1), guideDone: true };
    const b = { ...defaultSave(1), updatedAt: 5 };
    expect(mergeSaves(a, b).guideDone).toBe(true);
    expect(mergeSaves(b, a).guideDone).toBe(true);
  });
  it('le drapeau survit à l’enregistrement et à la relecture', () => {
    const mem = new MemoryStore();
    const store = new SaveStore(mem, SONGS);
    store.save({ ...store.load(), guideDone: true });
    expect(mem.getItem(SAVE_KEY)).toContain('guideDone');
    expect(new SaveStore(mem, SONGS).load().guideDone).toBe(true);
  });
});
