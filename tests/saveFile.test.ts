import { describe, expect, it } from 'vitest';
import { loadGame, memoryStorage, SAVE_KEY, saveGame, type LoadContext } from '../src/core/save';
import { adoptGame, gameFileName, readGameFile, writeGameFile } from '../src/core/saveFile';
import { DEFAULT_SETTINGS, markVisited, movePlayer, newGame, SAVE_VERSION, withAsset, withBadges, withFresh, withRecord, type GameState } from '../src/core/state';
import { saveContext } from '../src/saveContext';
import { buildWalkGrid } from '../src/world/grid';
import { buildValDAlea } from '../src/world/valdalea';

const context: LoadContext = {
  placeIds: new Set(['mairie', 'ecole']),
  actionIds: new Set(['mairie-accueil', 'mairie-dicrim', 'maison-kit']),
  chapterIds: new Set(['automne']),
  legacy: { chapterId: 'automne', prologue: ['mairie-accueil', 'mairie-dicrim'] },
  situationChoices: new Map([['enfants', new Set(['ecole', 'a-pied'])]]),
  badgeIds: new Set(['kit']),
  grants: new Map([['maison-kit', 'kit']]),
  documents: { ids: new Set(['dicrim', 'fiche']), earnedIn: (state) => (state.chapter.done.includes('mairie-dicrim') ? ['dicrim'] : []) },
  riskIds: new Set(['inondation', 'cavites']),
  isFree: (pos) => pos.x >= 0,
  spawn: { x: 100, y: 100 },
};

/** Une partie déjà avancée : des lieux, un geste, un kit, un badge marqué « nouveau », un indice, des réglages changés. */
function played(): GameState {
  let state = newGame({ x: 10, y: 20 }, { ...DEFAULT_SETTINGS, reducedMotion: true, hazardLayer: 'cavites', zoom: 3, sound: false, volume: 40, stick: true, stats: false });
  state = markVisited(markVisited(state, 'mairie'), 'ecole');
  state = movePlayer(state, { x: 42, y: 43 });
  state = { ...state, chapter: { ...state.chapter, phase: 'preparation', minutesLeft: 95, done: ['mairie-accueil', 'mairie-dicrim', 'maison-kit'] }, chapterId: 'automne', documents: ['dicrim'], seenVersion: '1.0.0-beta.1', guide: ['deplacer', 'ouvrir'] };
  state = withAsset(state, 'kit', 'automne');
  state = withRecord(state, 'automne', 72);
  state = withFresh(withBadges(state, ['kit']), 'badge', ['kit']);
  return state;
}

const at = new Date(2026, 10, 26, 23, 30);
const from = { version: '1.0.0-beta.1', at };

describe('partie dans un fichier', () => {
  it('nomme le fichier d’après le jeu et le jour, à l’heure du joueur', () => {
    expect(gameFileName(at)).toBe('valdalea-partie-2026-11-26.json');
    expect(gameFileName(new Date(2027, 0, 5))).toBe('valdalea-partie-2027-01-05.json');
  });

  it('une partie enregistrée puis reprise est identique', () => {
    const state = played();
    const result = readGameFile(writeGameFile(state, from), context);
    expect(result).toEqual({ ok: true, state, date: '2026-11-26' });
  });

  it('une partie neuve aussi', () => {
    const state = newGame({ x: 10, y: 20 });
    const result = readGameFile(writeGameFile(state, from), context);
    expect(result.ok && result.state).toEqual(state);
  });

  it('le fichier ne contient que le jeu, sa version, le jour et la partie', () => {
    const file = JSON.parse(writeGameFile(played(), from)) as Record<string, unknown>;
    expect(Object.keys(file)).toEqual(['jeu', 'version', 'date', 'partie']);
    expect(file.jeu).toBe('valdalea');
    expect(file.version).toBe('1.0.0-beta.1');
    expect(file.partie).toEqual(played());
  });

  it('passe par le même chemin que la sauvegarde du navigateur', () => {
    const state = played();
    const storage = memoryStorage();
    saveGame(storage, state);
    const result = readGameFile(writeGameFile(state, from), context);
    expect(result.ok && result.state).toEqual(loadGame(storage, context));
  });

  it('écarte les identifiants inconnus, comme la sauvegarde du navigateur', () => {
    const text = JSON.stringify({ jeu: 'valdalea', version: '1.0.0', date: '2026-11-26', partie: { version: SAVE_VERSION, player: { x: -5, y: 5 }, visited: ['mairie', 'disparu', 12], badges: ['kit', 'inconnu'] } });
    const result = readGameFile(text, context);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.visited).toEqual(['mairie']);
    expect(result.state.badges).toEqual(['kit']);
    // Une position qui n'est plus valable : retour au point de départ.
    expect(result.state.player).toEqual(context.spawn);
  });

  it('accepte une partie telle que le navigateur l’enregistre, sans son enveloppe', () => {
    const state = played();
    expect(readGameFile(JSON.stringify(state), context)).toEqual({ ok: true, state, date: null });
  });

  it('reprend une partie d’une version précédente', () => {
    const text = JSON.stringify({ jeu: 'valdalea', version: '0.1.0', date: '2026-10-01', partie: { version: 2, player: { x: 5, y: 5 }, visited: ['mairie'], chapter: { phase: 'preparation', minutesLeft: 60, done: ['maison-kit'], answers: {} } } });
    const result = readGameFile(text, context);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.version).toBe(SAVE_VERSION);
    expect(result.state.chapterId).toBe('automne');
    expect(result.state.chapter.done).toEqual(['mairie-accueil', 'mairie-dicrim', 'maison-kit']);
  });

  it('refuse un fichier abîmé', () => {
    const text = writeGameFile(played(), from);
    expect(readGameFile(text.slice(0, text.length / 2), context)).toEqual({ ok: false, reason: 'invalide' });
    expect(readGameFile('', context)).toEqual({ ok: false, reason: 'invalide' });
    expect(readGameFile('%PDF-1.7 pas du json', context)).toEqual({ ok: false, reason: 'invalide' });
  });

  it('refuse un fichier d’une autre application', () => {
    for (const other of [{ name: 'projet', version: '2.1.0', dependencies: {} }, [1, 2, 3], 42, null, 'partie', { jeu: 'autre-jeu', partie: played() }, { jeu: 'valdalea' }, { jeu: 'valdalea', partie: 'rien' }, { version: SAVE_VERSION }]) {
      expect(readGameFile(JSON.stringify(other), context), JSON.stringify(other).slice(0, 40)).toEqual({ ok: false, reason: 'invalide' });
    }
  });

  it('dit qu’une partie vient d’une version plus récente du jeu', () => {
    const newer = { ...played(), version: SAVE_VERSION + 1 };
    expect(readGameFile(JSON.stringify({ jeu: 'valdalea', version: '9.0.0', date: '2030-01-01', partie: newer }), context)).toEqual({ ok: false, reason: 'recent' });
    expect(readGameFile(JSON.stringify(newer), context)).toEqual({ ok: false, reason: 'recent' });
  });

  it('ne retient pas une date qui n’en est pas une', () => {
    for (const date of ['hier', '2026-13-45', 20261126, null]) {
      const result = readGameFile(JSON.stringify({ jeu: 'valdalea', version: '1.0.0', date, partie: played() }), context);
      expect(result.ok && result.date, String(date)).toBeNull();
    }
  });

  it('un fichier refusé ne touche pas à la partie du navigateur', () => {
    const storage = memoryStorage();
    saveGame(storage, played());
    const before = storage.getItem(SAVE_KEY);
    readGameFile('{pas du json', context);
    readGameFile(JSON.stringify({ jeu: 'autre' }), context);
    expect(storage.getItem(SAVE_KEY)).toBe(before);
  });
});

describe('partie reprise d’un fichier', () => {
  const here = { ...DEFAULT_SETTINGS, reducedMotion: false, zoom: 1, sound: true, volume: 80, stick: false, stats: true, hazardLayer: 'inondation' };

  it('apporte la partie, et garde les réglages de ce navigateur', () => {
    const imported = played();
    const adopted = adoptGame(imported, here);
    expect({ ...adopted, settings: imported.settings }).toEqual(imported);
    expect(adopted.settings).toMatchObject({ reducedMotion: false, zoom: 1, sound: true, volume: 80, stick: false });
  });

  it('reprend la carte de risque posée sur le plan : elle tient à la partie', () => {
    expect(adoptGame(played(), here).settings.hazardLayer).toBe('cavites');
  });

  it('laisse la mesure d’audience coupée si elle l’était ici ou dans la partie reprise', () => {
    const on = { ...played(), settings: { ...played().settings, stats: true } };
    expect(adoptGame(played(), here).settings.stats).toBe(false);
    expect(adoptGame(on, { ...here, stats: false }).settings.stats).toBe(false);
    expect(adoptGame(on, here).settings.stats).toBe(true);
  });
});

describe('sauvegardes des versions publiées, reprises d’un fichier', () => {
  const commune = buildValDAlea();
  const real = saveContext(commune, buildWalkGrid(commune));
  const saves = import.meta.glob<string>('./sauvegardes/*.json', { query: '?raw', import: 'default', eager: true });

  it.each(Object.entries(saves))('%s se reprend comme depuis le navigateur', (_path, raw) => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, raw);
    const result = readGameFile(raw, real);
    expect(result.ok && result.state).toEqual(loadGame(storage, real));
  });
});
