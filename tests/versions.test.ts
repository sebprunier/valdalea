import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import { CURRENT_VERSION, currentRelease, formatReleaseDate, RELEASES } from '../src/content/nouveautes';
import { LEGACY_SAVE_KEYS, loadGame, memoryStorage, SAVE_KEY } from '../src/core/save';
import { newGame, newsSeen, openedIn } from '../src/core/state';
import { saveContext } from '../src/saveContext';
import { buildWalkGrid } from '../src/world/grid';
import { buildValDAlea } from '../src/world/valdalea';

describe('journal des nouveautés', () => {
  it('a une entrée pour la version de package.json, en premier', () => {
    expect(CURRENT_VERSION).toBe(pkg.version);
    expect(RELEASES[0]?.version).toBe(pkg.version);
    expect(currentRelease()).toBe(RELEASES[0]);
  });

  it('décrit chaque version : un numéro, un nom, une date, et ce qui change', () => {
    const versions = RELEASES.map((release) => release.version);
    expect(new Set(versions).size, 'chaque version une seule fois').toBe(versions.length);
    RELEASES.forEach((release, index) => {
      expect(release.version, release.version).toMatch(/^\d+\.\d+\.\d+(-[0-9A-Za-z.]+)?$/);
      expect(release.nom.trim(), release.version).not.toBe('');
      expect(release.changements.length, release.version).toBeGreaterThan(0);
      for (const change of release.changements) expect(change.trim(), release.version).not.toBe('');
      // Seule la plus récente peut être encore en préparation, sans date.
      if (index > 0 || release.date !== null) expect(release.date, release.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
    const dates = RELEASES.flatMap((release) => (release.date ? [release.date] : []));
    expect(dates, 'de la plus récente à la plus ancienne').toEqual([...dates].sort().reverse());
  });

  it('écrit les dates en toutes lettres', () => {
    expect(formatReleaseDate('2026-12-04')).toBe('4 décembre 2026');
  });
});

describe('pastille des nouveautés', () => {
  it('une nouvelle partie part de la version en cours : rien de nouveau pour elle', () => {
    const state = openedIn(newGame({ x: 1, y: 1 }), '1.0.0-beta.1', true);
    expect(state.seenVersion).toBe('1.0.0-beta.1');
    expect(state.news).not.toContain('nouveautes');
  });

  it('une partie qui revient après une mise à jour voit la pastille, jusqu’à ce qu’elle ouvre l’application', () => {
    const before = openedIn(newGame({ x: 1, y: 1 }), '1.0.0-beta.1', true);
    const after = openedIn(before, '1.0.0-beta.2', false);
    expect(after.news).toContain('nouveautes');
    const read = newsSeen(after, '1.0.0-beta.2');
    expect(read.news).not.toContain('nouveautes');
    expect(read.seenVersion).toBe('1.0.0-beta.2');
    // Rouvrir le jeu dans la même version ne rallume rien.
    expect(openedIn(read, '1.0.0-beta.2', false).news).not.toContain('nouveautes');
  });
});

describe('sauvegardes des versions publiées', () => {
  const commune = buildValDAlea();
  const context = saveContext(commune, buildWalkGrid(commune));
  // Une vraie sauvegarde de chaque version publiée, telle que le navigateur l'a enregistrée.
  const saves = import.meta.glob<string>('./sauvegardes/*.json', { query: '?raw', import: 'default', eager: true });

  it('en garde au moins une', () => {
    expect(Object.keys(saves).length).toBeGreaterThan(0);
  });

  for (const [file, json] of Object.entries(saves)) {
    const version = file.replace(/^.*\/(.*)\.json$/, '$1');
    it(`reprend la partie enregistrée par la version ${version}`, () => {
      const storage = memoryStorage();
      // Jusqu'à la version 0.2.0, la partie était rangée sous l'ancienne clé : la reprise passe aussi par là.
      storage.setItem(file.endsWith('/0.2.0.json') ? LEGACY_SAVE_KEYS[0] : SAVE_KEY, json);
      const state = loadGame(storage, context);
      expect(state).not.toBeNull();
      const original = JSON.parse(json);
      // Rien de ce qui avait été fait n'est perdu.
      expect(state!.chapter.done).toEqual(original.chapter.done);
      expect(state!.chapterId).toBe(original.chapterId);
      expect(state!.visited).toEqual(original.visited);
      expect(state!.documents).toEqual(expect.arrayContaining(original.documents));
      // Revenue dans une nouvelle version, elle en voit les nouveautés. La sauvegarde de la version qui tourne (ajoutée
      // au moment de la publier) n'a, elle, rien de nouveau à voir.
      if (version !== CURRENT_VERSION) expect(openedIn(state!, CURRENT_VERSION, false).news).toContain('nouveautes');
      else expect(openedIn(state!, CURRENT_VERSION, false).news).not.toContain('nouveautes');
    });
  }
});
