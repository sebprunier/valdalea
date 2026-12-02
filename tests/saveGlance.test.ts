import { describe, expect, it } from 'vitest';
import { LEGACY_SAVE_KEYS, loadGame, memoryStorage, SAVE_KEY, saveGame, type LoadContext } from '../src/core/save';
import { glanceAtSave } from '../src/core/saveGlance';
import { DEFAULT_SETTINGS, newGame } from '../src/core/state';

const context: LoadContext = {
  placeIds: new Set(),
  actionIds: new Set(),
  chapterIds: new Set(),
  legacy: { chapterId: 'automne', prologue: [] },
  situationChoices: new Map(),
  badgeIds: new Set(),
  grants: new Map(),
  documents: { ids: new Set(), earnedIn: () => [] },
  riskIds: new Set(),
  isFree: () => true,
  spawn: { x: 0, y: 0 },
};

describe('coup d’œil à la partie enregistrée, depuis la page d’accueil', () => {
  it('rien d’enregistré : pas de partie, et la mesure d’audience à son réglage par défaut', () => {
    expect(glanceAtSave(memoryStorage())).toEqual({ exists: false, stats: DEFAULT_SETTINGS.stats });
  });

  it('voit la partie que le jeu enregistre, sous la même clé', () => {
    const storage = memoryStorage();
    saveGame(storage, newGame({ x: 10, y: 20 }));
    expect(storage.getItem(SAVE_KEY)).not.toBeNull();
    expect(glanceAtSave(storage)).toEqual({ exists: true, stats: true });
  });

  it('respecte la mesure d’audience coupée dans les réglages du jeu', () => {
    const storage = memoryStorage();
    saveGame(storage, newGame({ x: 10, y: 20 }, { ...DEFAULT_SETTINGS, stats: false }));
    expect(glanceAtSave(storage)).toEqual({ exists: true, stats: false });
  });

  it('voit aussi une partie restée sous une ancienne clé, que le jeu reprendra', () => {
    for (const key of LEGACY_SAVE_KEYS) {
      const storage = memoryStorage();
      storage.setItem(key, JSON.stringify({ version: 2, player: { x: 5, y: 5 }, settings: { stats: false } }));
      expect(glanceAtSave(storage), key).toEqual({ exists: true, stats: false });
    }
  });

  it('ne prend pas pour une partie ce que le jeu ne reprendrait pas', () => {
    for (const raw of ['', '{pas du json', '42', 'null', '[1, 2]', '{"jeu":"autre"}', '{"version":3}', '{"version":"3","player":{"x":1,"y":2}}']) {
      const storage = memoryStorage();
      storage.setItem(SAVE_KEY, raw);
      expect(glanceAtSave(storage), raw).toEqual({ exists: false, stats: true });
      expect(loadGame(storage, context), raw).toBeNull();
    }
  });

  it('un stockage que le navigateur refuse ne casse pas la page', () => {
    const refused = {
      getItem: (): string | null => {
        throw new Error('SecurityError');
      },
    };
    expect(glanceAtSave(refused)).toEqual({ exists: false, stats: true });
  });

  it('ne touche à rien : la partie reste telle qu’elle est', () => {
    const storage = memoryStorage();
    saveGame(storage, newGame({ x: 10, y: 20 }));
    const before = storage.getItem(SAVE_KEY);
    glanceAtSave(storage);
    expect(storage.getItem(SAVE_KEY)).toBe(before);
  });
});
