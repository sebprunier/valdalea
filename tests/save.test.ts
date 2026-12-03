import { describe, expect, it } from 'vitest';
import { clearGame, LEGACY_SAVE_KEYS, loadGame, memoryStorage, SAVE_KEY, saveGame, type LoadContext } from '../src/core/save';
import { DEFAULT_SETTINGS, freshOf, markVisited, movePlayer, newGame, onlyNews, withAsset, withFresh, withNews, withoutNews, withRecord, withResult } from '../src/core/state';
import { Store } from '../src/core/store';

const context: LoadContext = {
  placeIds: new Set(['mairie', 'ecole']),
  actionIds: new Set(['mairie-accueil', 'mairie-dicrim', 'maison-kit']),
  chapterIds: new Set(['automne']),
  legacy: { chapterId: 'automne', prologue: ['mairie-accueil', 'mairie-dicrim'] },
  situationChoices: new Map([['enfants', new Set(['ecole', 'a-pied'])]]),
  badgeIds: new Set(['kit']),
  grants: new Map([['maison-kit', 'kit']]),
  // Un seul document, pour ces tests : il s'obtient en lisant le DICRIM.
  documents: { ids: new Set(['dicrim', 'fiche']), earnedIn: (state) => (state.chapter.done.includes('mairie-dicrim') ? ['dicrim'] : []) },
  riskIds: new Set(['inondation', 'cavites']),
  isFree: (pos) => pos.x >= 0,
  spawn: { x: 100, y: 100 },
};

describe('sauvegarde', () => {
  it('relit ce qui a été enregistré', () => {
    const storage = memoryStorage();
    let state = newGame({ x: 10, y: 20 });
    state = markVisited(state, 'mairie');
    state = movePlayer(state, { x: 42, y: 43 });
    state = withAsset(state, 'kit', 'automne');
    expect(saveGame(storage, state)).toBe(true);
    expect(loadGame(storage, context)).toEqual(state);
  });

  it("renvoie null s'il n'y a pas de partie", () => {
    expect(loadGame(memoryStorage(), context)).toBeNull();
  });

  it('ignore une sauvegarde corrompue ou d’une autre version', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, '{pas du json');
    expect(loadGame(storage, context)).toBeNull();
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 99, player: { x: 1, y: 1 } }));
    expect(loadGame(storage, context)).toBeNull();
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 2, player: { x: 'a', y: 1 } }));
    expect(loadGame(storage, context)).toBeNull();
    storage.setItem(SAVE_KEY, JSON.stringify([1, 2, 3]));
    expect(loadGame(storage, context)).toBeNull();
  });

  it('écarte les lieux inconnus et les doublons', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({ version: 2, player: { x: 5, y: 5 }, visited: ['mairie', 'disparu', 'mairie', 12], settings: {} }),
    );
    expect(loadGame(storage, context)?.visited).toEqual(['mairie']);
  });

  it('replace le joueur au départ si sa position n’est plus valable', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 2, player: { x: -50, y: 5 }, visited: [] }));
    expect(loadGame(storage, context)?.player).toEqual(context.spawn);
  });

  it('reprend une partie de la version 1 au prologue', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 1, player: { x: 5, y: 5 }, visited: ['mairie'], settings: { reducedMotion: true } }));
    const state = loadGame(storage, context);
    expect(state?.version).toBe(3);
    expect(state?.chapterId).toBeNull();
    expect(state?.visited).toEqual(['mairie']);
    expect(state?.chapter.phase).toBe('accueil');
    expect(state?.badges).toEqual([]);
    expect(state?.settings).toEqual({ reducedMotion: true, hazardLayer: null, zoom: null, sound: true, volume: 100, stick: false, stats: true });
  });

  it('nettoie un chapitre sauvegardé : actions, réponses et badges inconnus sont écartés', () => {
    const storage = memoryStorage();
    storage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 2,
        player: { x: 5, y: 5 },
        chapter: { phase: 'crise', minutesLeft: -4, done: ['maison-kit', 'inventee'], answers: { enfants: 'ecole', cave: 'descendre', autre: 3 } },
        badges: ['kit', 'triche'],
      }),
    );
    const state = loadGame(storage, context);
    // Partie de la version 2 : elle était dans le seul chapitre d'alors, et reçoit les acquis du prologue.
    expect(state?.chapter).toEqual({ phase: 'crise', minutesLeft: 0, done: ['mairie-accueil', 'mairie-dicrim', 'maison-kit'], answers: { enfants: 'ecole' } });
    expect(state?.chapterId).toBe('automne');
    expect(state?.badges).toEqual(['kit']);
  });

  it('reprend une partie de la version 2 restée à l’accueil sans lui prêter de chapitre', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 2, player: { x: 5, y: 5 }, chapter: { phase: 'accueil', minutesLeft: 0, done: [], answers: {} } }));
    const state = loadGame(storage, context);
    expect(state?.chapter.phase).toBe('accueil');
    expect(state?.chapterId).toBeNull();
  });

  it('reprend le chapitre choisi et les indices obtenus, en écartant ce qui est inconnu', () => {
    const storage = memoryStorage();
    const write = (extra: object) => storage.setItem(SAVE_KEY, JSON.stringify({ version: 3, player: { x: 5, y: 5 }, ...extra }));
    write({ chapterId: 'automne', chapter: { phase: 'vigilance', minutesLeft: 90, done: ['mairie-accueil', 'mairie-dicrim'], answers: {} }, record: { automne: 71.4, hiver: 50, ete: 'beaucoup' } });
    let state = loadGame(storage, context);
    expect(state?.chapterId).toBe('automne');
    expect(state?.chapter.phase).toBe('vigilance');
    expect(state?.record).toEqual({ automne: 71 });
    // Un chapitre en cours qui n'existe plus : retour au choix, prologue acquis.
    write({ chapterId: 'disparu', chapter: { phase: 'vigilance', minutesLeft: 90, done: ['mairie-accueil', 'mairie-dicrim'], answers: {} } });
    state = loadGame(storage, context);
    expect(state?.chapterId).toBeNull();
    expect(state?.chapter).toEqual({ phase: 'libre', minutesLeft: 0, done: ['mairie-accueil', 'mairie-dicrim'], answers: {} });
  });

  it('reprend ce que le joueur garde d’un chapitre à l’autre, en écartant ce qui est inconnu', () => {
    const storage = memoryStorage();
    const write = (extra: object) => storage.setItem(SAVE_KEY, JSON.stringify({ version: 3, player: { x: 5, y: 5 }, ...extra }));
    write({ assets: { kit: 'automne', jetpack: 'automne' } });
    expect(loadGame(storage, context)?.assets).toEqual({ kit: 'automne' });
    write({ assets: { kit: 'disparu' } });
    expect(loadGame(storage, context)?.assets).toEqual({});
    // Préparé hors chapitre : il vaut pour tous.
    write({ assets: { kit: 'hors-chapitre' } });
    expect(loadGame(storage, context)?.assets).toEqual({ kit: 'hors-chapitre' });
    write({ assets: ['kit'] });
    expect(loadGame(storage, context)?.assets).toEqual({});
    // Une partie d'avant les acquis, enregistrée en cours de chapitre : le kit déjà préparé est retenu.
    write({ chapterId: 'automne', chapter: { phase: 'preparation', minutesLeft: 200, done: ['mairie-accueil', 'mairie-dicrim', 'maison-kit'], answers: {} } });
    expect(loadGame(storage, context)?.assets).toEqual({ kit: 'automne' });
    write({ chapterId: 'automne', chapter: { phase: 'preparation', minutesLeft: 200, done: ['mairie-accueil', 'mairie-dicrim'], answers: {} } });
    expect(loadGame(storage, context)?.assets).toEqual({});
  });

  it('garde la dernière partie de chaque chapitre mené au bout, pour en redonner le bilan', () => {
    const storage = memoryStorage();
    const write = (extra: object) => storage.setItem(SAVE_KEY, JSON.stringify({ version: 3, player: { x: 5, y: 5 }, ...extra }));
    write({ results: { automne: { done: ['maison-kit', 'inventee'], answers: { enfants: 'ecole', cave: 'descendre' } }, disparu: { done: [], answers: {} }, hiver: 3 } });
    expect(loadGame(storage, context)?.results).toEqual({ automne: { done: ['maison-kit'], answers: { enfants: 'ecole' } } });
    // Une partie d'avant, enregistrée sur son bilan : il est gardé.
    write({ chapterId: 'automne', chapter: { phase: 'bilan', minutesLeft: 0, done: ['mairie-accueil', 'mairie-dicrim', 'maison-kit'], answers: { enfants: 'a-pied' } } });
    expect(loadGame(storage, context)?.results).toEqual({ automne: { done: ['mairie-accueil', 'mairie-dicrim', 'maison-kit'], answers: { enfants: 'a-pied' } } });
    // En cours de chapitre : rien à garder encore.
    write({ chapterId: 'automne', chapter: { phase: 'crise', minutesLeft: 0, done: ['mairie-accueil', 'mairie-dicrim'], answers: {} } });
    expect(loadGame(storage, context)?.results).toEqual({});
  });

  it('repart d’un chapitre neuf si la phase sauvegardée est inconnue', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 2, player: { x: 5, y: 5 }, chapter: { phase: 'hiver', done: ['maison-kit'] } }));
    expect(loadGame(storage, context)?.chapter.phase).toBe('accueil');
  });

  it('reprend la carte de risque affichée, y compris depuis l’ancien format oui/non', () => {
    const storage = memoryStorage();
    const write = (hazardLayer: unknown) => storage.setItem(SAVE_KEY, JSON.stringify({ version: 2, player: { x: 5, y: 5 }, settings: { hazardLayer } }));
    write(true);
    expect(loadGame(storage, context)?.settings.hazardLayer).toBe('inondation');
    write('cavites');
    expect(loadGame(storage, context)?.settings.hazardLayer).toBe('cavites');
    write('inconnue');
    expect(loadGame(storage, context)?.settings.hazardLayer).toBeNull();
    write(false);
    expect(loadGame(storage, context)?.settings.hazardLayer).toBeNull();
  });

  it('reprend les nouveautés du téléphone et le niveau de zoom, en écartant ce qui est inconnu', () => {
    const storage = memoryStorage();
    const write = (extra: object) => storage.setItem(SAVE_KEY, JSON.stringify({ version: 2, player: { x: 5, y: 5 }, ...extra }));
    write({ news: ['chapitres', 'inconnue', 'chapitres', 3], settings: { zoom: 1 } });
    expect(loadGame(storage, context)?.news).toEqual(['chapitres']);
    expect(loadGame(storage, context)?.settings.zoom).toBe(1);
    // Une sauvegarde d'avant ces réglages, ou une valeur aberrante : valeurs par défaut.
    write({ settings: { zoom: 2.5 } });
    expect(loadGame(storage, context)?.news).toEqual([]);
    expect(loadGame(storage, context)?.settings.zoom).toBeNull();
    write({ settings: { zoom: -1 } });
    expect(loadGame(storage, context)?.settings.zoom).toBeNull();
  });

  it('garde le son actif tant que le joueur ne l’a pas coupé', () => {
    const storage = memoryStorage();
    const write = (settings: object) => storage.setItem(SAVE_KEY, JSON.stringify({ version: 2, player: { x: 5, y: 5 }, settings }));
    write({});
    expect(loadGame(storage, context)?.settings.sound).toBe(true);
    write({ sound: false });
    expect(loadGame(storage, context)?.settings.sound).toBe(false);
    write({ sound: 'oui' });
    expect(loadGame(storage, context)?.settings.sound).toBe(true);
  });

  it('masque la manette de déplacement tant que le joueur ne l’a pas demandée, y compris dans une partie d’avant ce réglage', () => {
    const storage = memoryStorage();
    const write = (settings: object) => storage.setItem(SAVE_KEY, JSON.stringify({ version: 3, player: { x: 5, y: 5 }, settings }));
    write({});
    expect(loadGame(storage, context)?.settings.stick).toBe(false);
    write({ stick: true });
    expect(loadGame(storage, context)?.settings.stick).toBe(true);
    write({ stick: 'oui' });
    expect(loadGame(storage, context)?.settings.stick).toBe(false);
    // Le réglage survit à l'enregistrement.
    saveGame(storage, newGame({ x: 1, y: 1 }, { ...DEFAULT_SETTINGS, stick: true }));
    expect(loadGame(storage, context)?.settings.stick).toBe(true);
  });

  it('garde le volume choisi ; il est au plus fort tant que le joueur ne l’a pas baissé, y compris dans une partie d’avant ce réglage', () => {
    const storage = memoryStorage();
    const write = (settings: object) => storage.setItem(SAVE_KEY, JSON.stringify({ version: 3, player: { x: 5, y: 5 }, settings }));
    write({});
    expect(loadGame(storage, context)?.settings.volume).toBe(100);
    write({ volume: 40 });
    expect(loadGame(storage, context)?.settings.volume).toBe(40);
    // Hors des paliers ou des bornes : ramené au palier le plus proche. Couper le son, c'est l'autre réglage.
    for (const [written, read] of [[44, 40], [0, 10], [-20, 10], [250, 100]]) {
      write({ volume: written });
      expect(loadGame(storage, context)?.settings.volume, String(written)).toBe(read);
    }
    for (const written of ['fort', null, Number.NaN, true]) {
      write({ volume: written });
      expect(loadGame(storage, context)?.settings.volume, String(written)).toBe(100);
    }
    // Le réglage survit à l'enregistrement.
    saveGame(storage, newGame({ x: 1, y: 1 }, { ...DEFAULT_SETTINGS, volume: 30 }));
    expect(loadGame(storage, context)?.settings.volume).toBe(30);
  });

  it('montre la consigne pour se déplacer à une nouvelle partie, jusqu’à ce que le joueur se soit déplacé', () => {
    const storage = memoryStorage();
    expect(newGame({ x: 10, y: 10 }).moveHint).toBe(true);
    saveGame(storage, newGame({ x: 10, y: 10 }));
    expect(loadGame(storage, context)?.moveHint).toBe(true);
    // Une fois le joueur déplacé, elle ne revient pas.
    saveGame(storage, { ...newGame({ x: 10, y: 10 }), moveHint: false });
    expect(loadGame(storage, context)?.moveHint).toBe(false);
  });

  it('reprend une partie de la découverte guidée d’avant : la consigne, seulement si le joueur ne s’était pas encore déplacé', () => {
    const storage = memoryStorage();
    const { moveHint: _moveHint, ...before } = newGame({ x: 10, y: 10 });
    const withGuide = (guide: unknown): boolean | undefined => {
      storage.setItem(SAVE_KEY, JSON.stringify({ ...before, guide }));
      return loadGame(storage, context)?.moveHint;
    };
    expect(withGuide([])).toBe(true);
    expect(withGuide(['ouvrir'])).toBe(true);
    expect(withGuide(['deplacer', 'ouvrir'])).toBe(false);
    // Découverte terminée ou passée.
    expect(withGuide(null)).toBe(false);
    // Une partie d'avant la découverte.
    storage.setItem(SAVE_KEY, JSON.stringify(before));
    expect(loadGame(storage, context)?.moveHint).toBe(false);
    // Le champ d'avant ne reste pas dans la partie reprise.
    storage.setItem(SAVE_KEY, JSON.stringify({ ...before, guide: ['deplacer'] }));
    expect(loadGame(storage, context)).not.toHaveProperty('guide');
  });

  it('reprend une partie enregistrée sous l’ancienne clé, et la range sous la nouvelle', () => {
    const storage = memoryStorage();
    const state = markVisited(newGame({ x: 10, y: 20 }), 'mairie');
    storage.setItem(LEGACY_SAVE_KEYS[0], JSON.stringify(state));
    expect(loadGame(storage, context)).toEqual(state);
    expect(storage.getItem(SAVE_KEY)).toBe(JSON.stringify(state));
    expect(storage.getItem(LEGACY_SAVE_KEYS[0])).toBeNull();
    // La nouvelle clé l'emporte : une ancienne partie restée là ne remplace pas la partie en cours.
    storage.setItem(LEGACY_SAVE_KEYS[0], JSON.stringify(newGame({ x: 1, y: 1 })));
    expect(loadGame(storage, context)).toEqual(state);
  });

  it('garde la mesure d’audience active tant que le joueur ne l’a pas coupée', () => {
    const storage = memoryStorage();
    const write = (settings: object) => storage.setItem(SAVE_KEY, JSON.stringify({ version: 3, player: { x: 5, y: 5 }, settings }));
    write({});
    expect(loadGame(storage, context)?.settings.stats).toBe(true);
    write({ stats: false });
    expect(loadGame(storage, context)?.settings.stats).toBe(false);
  });

  it('efface la partie', () => {
    const storage = memoryStorage();
    saveGame(storage, newGame({ x: 1, y: 1 }));
    clearGame(storage);
    expect(loadGame(storage, context)).toBeNull();
  });

  it('signale un échec d’écriture sans lever d’erreur', () => {
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined,
    };
    expect(saveGame(full, newGame({ x: 1, y: 1 }))).toBe(false);
  });
});

describe('état', () => {
  it('ne recrée pas l’état quand rien ne change', () => {
    const state = markVisited(newGame({ x: 1, y: 1 }), 'mairie');
    expect(markVisited(state, 'mairie')).toBe(state);
    expect(movePlayer(state, { x: 1, y: 1 })).toBe(state);
  });

  it('garde les documents rangés dans le téléphone, et écarte ceux qui n’existent pas', () => {
    const storage = memoryStorage();
    saveGame(storage, { ...newGame({ x: 1, y: 1 }), documents: ['fiche', 'inconnu', 'fiche'] });
    expect(loadGame(storage, context)?.documents).toEqual(['fiche']);
  });

  it('retrouve, dans une partie d’avant l’application Documents, ceux que ses gestes lui avaient valus', () => {
    const storage = memoryStorage();
    const old: Record<string, unknown> = { ...newGame({ x: 1, y: 1 }), chapter: { phase: 'libre', minutesLeft: 0, done: ['mairie-accueil', 'mairie-dicrim'], answers: {} }, news: ['dicrim', 'badges'] };
    delete old.documents;
    storage.setItem(SAVE_KEY, JSON.stringify(old));
    const loaded = loadGame(storage, context)!;
    expect(loaded.documents).toEqual(['dicrim']);
    // L'application DICRIM est devenue l'application Documents, les Badges ont rejoint les Chapitres : leur pastille « nouveau » les suit.
    expect(loaded.news).toEqual(['documents', 'chapitres']);
    // Une partie toute neuve n'a encore rien.
    saveGame(storage, newGame({ x: 1, y: 1 }));
    expect(loadGame(storage, context)?.documents).toEqual([]);
  });

  it('signale une nouveauté une seule fois, et la retire quand elle a été vue', () => {
    const state = withNews(newGame({ x: 1, y: 1 }), 'meteo');
    expect(withNews(state, 'meteo')).toBe(state);
    expect(withNews(state, 'chapitres').news).toEqual(['meteo', 'chapitres']);
    expect(withoutNews(state, 'meteo').news).toEqual([]);
    expect(withoutNews(state, 'documents')).toBe(state);
  });

  it('retient ce qui est nouveau dans une application, élément par élément, jusqu’à ce qu’elle soit ouverte', () => {
    // Un badge et un bilan sont dans les Chapitres ; un document, dans les Documents.
    let state = withFresh(newGame({ x: 1, y: 1 }), 'badge', ['kit']);
    state = withFresh(state, 'bilan', ['automne']);
    state = withFresh(state, 'document', ['dicrim', 'fiche']);
    expect(state.news).toEqual(['chapitres', 'documents']);
    expect(freshOf(state, 'badge')).toEqual(['kit']);
    expect(freshOf(state, 'bilan')).toEqual(['automne']);
    expect(freshOf(state, 'document')).toEqual(['dicrim', 'fiche']);
    // Rien de nouveau : rien ne change. Un même élément n'est pas compté deux fois.
    expect(withFresh(state, 'badge', [])).toBe(state);
    expect(withFresh(state, 'badge', ['kit'])).toBe(state);
    // Ouvrir les Chapitres : leur pastille s'efface, et leurs nouveautés avec ; celles des Documents restent.
    const seen = withoutNews(state, 'chapitres');
    expect(seen.news).toEqual(['documents']);
    expect(seen.fresh).toEqual(['document:dicrim', 'document:fiche']);
    // Au début d'un chapitre, seules les nouveautés des documents restent.
    const begun = onlyNews(state, ['documents']);
    expect(begun.news).toEqual(['documents']);
    expect(begun.fresh).toEqual(['document:dicrim', 'document:fiche']);
  });

  it('reprend ce qui est nouveau, en écartant ce qui est inconnu ou n’a plus de pastille', () => {
    const storage = memoryStorage();
    saveGame(storage, withFresh(withFresh(newGame({ x: 1, y: 1 }), 'badge', ['kit']), 'document', ['fiche']));
    expect(loadGame(storage, context)?.fresh).toEqual(['badge:kit', 'document:fiche']);
    const write = (news: unknown, fresh: unknown) => storage.setItem(SAVE_KEY, JSON.stringify({ version: 3, player: { x: 5, y: 5 }, news, fresh }));
    // Un badge, un chapitre ou un document qui n'existe pas ; une clé qui ne désigne rien ; un doublon.
    write(['chapitres', 'documents'], ['badge:kit', 'badge:kit', 'badge:inconnu', 'bilan:automne', 'bilan:ailleurs', 'document:fiche', 'meteo:orange', 'kit', 7]);
    expect(loadGame(storage, context)?.fresh).toEqual(['badge:kit', 'bilan:automne', 'document:fiche']);
    // Sans la pastille de son application, un élément n'est plus nouveau.
    write(['documents'], ['badge:kit', 'document:fiche']);
    expect(loadGame(storage, context)?.fresh).toEqual(['document:fiche']);
    // Une partie d'avant : la pastille seule, sans rien de marqué.
    write(['chapitres'], undefined);
    expect(loadGame(storage, context)?.fresh).toEqual([]);
    expect(loadGame(storage, context)?.news).toEqual(['chapitres']);
  });

  it('reporte la pastille d’une application disparue sur celle qui la remplace, une seule fois', () => {
    const storage = memoryStorage();
    // Les Alertes sont rangées dans les Messages, les Badges dans les Chapitres.
    storage.setItem(SAVE_KEY, JSON.stringify({ version: 3, player: { x: 5, y: 5 }, news: ['alertes', 'messages', 'badges', 'carte'] }));
    expect(loadGame(storage, context)?.news).toEqual(['messages', 'chapitres']);
  });

  it('retient le premier chapitre où un acquis a été obtenu', () => {
    const state = withAsset(newGame({ x: 1, y: 1 }), 'kit', 'ete');
    expect(state.assets).toEqual({ kit: 'ete' });
    expect(withAsset(state, 'kit', 'automne')).toBe(state);
  });

  it('garde la partie achevée sans la lier à celle qui continue', () => {
    const chapter = { phase: 'bilan' as const, minutesLeft: 0, done: ['maison-kit'], answers: { enfants: 'ecole' } };
    const state = withResult(newGame({ x: 1, y: 1 }), 'automne', chapter);
    expect(state.results.automne).toEqual({ done: ['maison-kit'], answers: { enfants: 'ecole' } });
    expect(state.results.automne.done).not.toBe(chapter.done);
  });

  it('ne retient que le meilleur indice d’un chapitre', () => {
    const state = withRecord(newGame({ x: 1, y: 1 }), 'automne', 57);
    expect(state.record).toEqual({ automne: 57 });
    expect(withRecord(state, 'automne', 43)).toBe(state);
    expect(withRecord(state, 'automne', 86).record).toEqual({ automne: 86 });
  });

  it('prévient les abonnés uniquement en cas de changement', () => {
    const store = new Store(newGame({ x: 1, y: 1 }));
    let calls = 0;
    const unsubscribe = store.subscribe(() => calls++);
    store.update((s) => s);
    store.update((s) => markVisited(s, 'ecole'));
    unsubscribe();
    store.update((s) => markVisited(s, 'mairie'));
    expect(calls).toBe(1);
  });
});
