import { newChapter, type Chapter } from './chapter';
import type { Vec } from './geometry';
import { newGuide, type GuideProgress } from './guide';

export const SAVE_VERSION = 3;

export interface Settings {
  /** `null` : suivre le réglage du système (prefers-reduced-motion). */
  reducedMotion: boolean | null;
  /** Carte de risque affichée par-dessus le plan (disponible une fois le DICRIM consulté) ; `null` : aucune. */
  hazardLayer: string | null;
  /** Niveau de zoom de la carte ; `null` : le niveau par défaut. */
  zoom: number | null;
  /** Son du jeu : ambiance et signaux. */
  sound: boolean;
  /** Volume du son, de `VOLUME_STEP` à 100 : le joueur le baisse sans couper le son. */
  volume: number;
  /** Manette de déplacement, sur un écran tactile. Masquée tant que le joueur ne l'a pas demandée : toucher la carte suffit. */
  stick: boolean;
  /** Mesure d'audience anonyme : active tant que le joueur ne l'a pas coupée. */
  stats: boolean;
}

/** Applications du téléphone qui peuvent signaler une nouveauté. */
export const NEWS_IDS = ['messages', 'meteo', 'documents', 'chapitres', 'nouveautes'] as const;
export type NewsId = (typeof NEWS_IDS)[number];

/**
 * Ce qui est nouveau dans une application, élément par élément : la pastille dit dans quelle application regarder,
 * ceci dit quoi y regarder. Un badge et un bilan sont dans les Chapitres ; un document, dans les Documents.
 */
export const FRESH_KINDS = { badge: 'chapitres', bilan: 'chapitres', document: 'documents' } as const satisfies Record<string, NewsId>;
export type FreshKind = keyof typeof FRESH_KINDS;

const freshKey = (kind: FreshKind, id: string): string => `${kind}:${id}`;
/** L'application où se trouve un élément nouveau, d'après sa clé ; `null` si la clé n'en désigne aucun. */
export function freshApp(key: string): NewsId | null {
  const kind = key.slice(0, key.indexOf(':'));
  return kind in FRESH_KINDS ? FRESH_KINDS[kind as FreshKind] : null;
}

/** Ce qu'il faut garder d'un chapitre mené au bout pour en redonner le bilan : les gestes accomplis et les décisions prises. */
export interface ChapterRun {
  done: string[];
  answers: Record<string, string>;
}

/** Tout ce qui est sauvegardé d'une partie. Aucune donnée personnelle. */
export interface GameState {
  version: typeof SAVE_VERSION;
  player: Vec;
  /** Identifiants des lieux dont la fiche a été ouverte. */
  visited: string[];
  /** Où en est la partie : le prologue, puis le chapitre en cours. */
  chapter: Chapter;
  /** Chapitre choisi : celui qui est en cours, ou le dernier joué. `null` tant qu'aucun n'a été choisi. */
  chapterId: string | null;
  /** Chapitres menés au bout : meilleur indice de préparation obtenu, de 0 à 100. */
  record: Record<string, number>;
  /** Chapitres menés au bout : la dernière partie jouée de chacun, d'où son bilan se retrouve à tout moment. */
  results: Record<string, ChapterRun>;
  /** Badges obtenus, conservés d'une partie à l'autre du chapitre. */
  badges: string[];
  /** Ce que le joueur garde d'un chapitre à l'autre (son kit d'urgence), avec le chapitre où il l'a obtenu, ou `hors-chapitre`. */
  assets: Record<string, string>;
  /** Documents rangés dans le téléphone : le DICRIM, la brochure de l'usine, les fiches officielles. Une fois obtenus, ils y restent. */
  documents: string[];
  /** Applications du téléphone où quelque chose de nouveau attend d'être regardé. */
  news: NewsId[];
  /** Ce qui y est nouveau, élément par élément (« badge:memoire », « document:dicrim ») : marqué « nouveau » à l'ouverture de l'application. */
  fresh: string[];
  /** La dernière version du jeu dont le joueur a vu les nouveautés ; `null` pour une partie d'avant elles. */
  seenVersion: string | null;
  /** La découverte guidée du jeu : les étapes faites ; `null` une fois terminée ou passée (voir core/guide). */
  guide: GuideProgress;
  settings: Settings;
}

/** Le volume se règle par paliers, du premier palier à 100 : le couper tout à fait, c'est couper le son. */
export const VOLUME_STEP = 10;

/** Ramène un volume sur un palier, dans ses bornes. */
export function clampVolume(volume: number): number {
  return Math.min(100, Math.max(VOLUME_STEP, Math.round(volume / VOLUME_STEP) * VOLUME_STEP));
}

export const DEFAULT_SETTINGS: Settings = { reducedMotion: null, hazardLayer: null, zoom: null, sound: true, volume: 100, stick: false, stats: true };

export function newGame(spawn: Vec, settings: Settings = DEFAULT_SETTINGS, badges: string[] = []): GameState {
  return { version: SAVE_VERSION, player: { ...spawn }, visited: [], chapter: newChapter(), chapterId: null, record: {}, results: {}, badges, assets: {}, documents: [], news: [], fresh: [], seenVersion: null, guide: newGuide(), settings };
}

/** Origine d'un acquis obtenu hors chapitre : il vaut alors pour tous les chapitres. */
export const OFF_CHAPTER = 'hors-chapitre';

/** Le joueur vient d'acquérir quelque chose qu'il gardera dans les chapitres suivants. Le premier chapitre où il l'obtient fait foi. */
export function withAsset(state: GameState, asset: string, chapterId: string): GameState {
  return asset in state.assets ? state : { ...state, assets: { ...state.assets, [asset]: chapterId } };
}

/** Retient l'indice de préparation d'un chapitre mené au bout, s'il est meilleur que le précédent. */
export function withRecord(state: GameState, chapterId: string, score: number): GameState {
  if ((state.record[chapterId] ?? -1) >= score) return state;
  return { ...state, record: { ...state.record, [chapterId]: score } };
}

/** Garde la partie qui vient de s'achever : le bilan du chapitre se retrouvera dans le téléphone. */
export function withResult(state: GameState, chapterId: string, chapter: Chapter): GameState {
  return { ...state, results: { ...state.results, [chapterId]: { done: [...chapter.done], answers: { ...chapter.answers } } } };
}

/** Range de nouveaux documents dans le téléphone. Ceux qui y sont déjà n'y entrent pas deux fois. */
export function withDocuments(state: GameState, ids: readonly string[]): GameState {
  const fresh = ids.filter((id) => !state.documents.includes(id));
  return fresh.length === 0 ? state : { ...state, documents: [...state.documents, ...fresh] };
}

/** Signale une nouveauté dans une application du téléphone. */
export function withNews(state: GameState, id: NewsId): GameState {
  return state.news.includes(id) ? state : { ...state, news: [...state.news, id] };
}

/** La nouveauté a été regardée : la pastille de l'application s'efface, et ce qui y était nouveau ne l'est plus. */
export function withoutNews(state: GameState, id: NewsId): GameState {
  const fresh = state.fresh.filter((key) => freshApp(key) !== id);
  if (!state.news.includes(id) && fresh.length === state.fresh.length) return state;
  return { ...state, news: state.news.filter((other) => other !== id), fresh };
}

/** Ne garde que les nouveautés de ces applications (au début d'un chapitre, celles du précédent n'ont plus cours). */
export function onlyNews(state: GameState, kept: readonly NewsId[]): GameState {
  return { ...state, news: state.news.filter((id) => kept.includes(id)), fresh: state.fresh.filter((key) => kept.includes(freshApp(key) as NewsId)) };
}

/** Des éléments nouveaux arrivent dans le téléphone : leur application reçoit sa pastille, et eux seront marqués « nouveau ». */
export function withFresh(state: GameState, kind: FreshKind, ids: readonly string[]): GameState {
  if (ids.length === 0) return state;
  const added = ids.map((id) => freshKey(kind, id)).filter((key) => !state.fresh.includes(key));
  const next = withNews(state, FRESH_KINDS[kind]);
  return added.length === 0 ? next : { ...next, fresh: [...next.fresh, ...added] };
}

/** Les éléments nouveaux d'une sorte : les badges, les bilans ou les documents. */
export function freshOf(state: Pick<GameState, 'fresh'>, kind: FreshKind): string[] {
  const prefix = `${kind}:`;
  return state.fresh.filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length));
}

/**
 * À l'ouverture du jeu, dans la version `version`. Une nouvelle partie n'a rien à découvrir : elle part de cette
 * version. Une partie qui n'en a pas encore vu les nouveautés reçoit la pastille des Nouveautés (dans Paramètres).
 */
export function openedIn(state: GameState, version: string, fresh: boolean): GameState {
  if (fresh) return { ...state, seenVersion: version };
  return state.seenVersion === version ? state : withNews(state, 'nouveautes');
}

/** Le joueur a ouvert la page Nouveautés : celles de la version `version` sont vues. */
export function newsSeen(state: GameState, version: string): GameState {
  const after = withoutNews(state, 'nouveautes');
  return after.seenVersion === version ? after : { ...after, seenVersion: version };
}

export function markVisited(state: GameState, placeId: string): GameState {
  if (state.visited.includes(placeId)) return state;
  return { ...state, visited: [...state.visited, placeId] };
}

export function movePlayer(state: GameState, pos: Vec): GameState {
  if (state.player.x === pos.x && state.player.y === pos.y) return state;
  return { ...state, player: { x: pos.x, y: pos.y } };
}

export function withChapter(state: GameState, chapter: Chapter): GameState {
  return chapter === state.chapter ? state : { ...state, chapter };
}

export function withBadges(state: GameState, earned: readonly string[]): GameState {
  const fresh = earned.filter((id) => !state.badges.includes(id));
  return fresh.length === 0 ? state : { ...state, badges: [...state.badges, ...fresh] };
}
