import { readGame, type LoadContext } from './save';
import { SAVE_VERSION, type GameState, type Settings } from './state';

/**
 * La partie dans un fichier : le joueur la met à l'abri, la reprend sur un autre appareil, ou la joint à un
 * signalement. Le fichier ne contient que l'état de la partie, tel que le navigateur l'enregistre, avec la version
 * du jeu et le jour : aucune donnée personnelle.
 *
 * À la reprise, il passe par le même chemin que la sauvegarde du navigateur (`readGame`) : les parties des versions
 * précédentes sont reprises, et rien de ce qu'il contient n'est tenu pour fiable. Sans DOM.
 */

/** Ce qui marque un fichier comme une partie de ce jeu. */
const GAME = 'valdalea';

const two = (value: number): string => String(value).padStart(2, '0');
/** Le jour, à l'heure du joueur : « 2026-11-26 ». */
const dayOf = (at: Date): string => `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;

/** Le nom du fichier : « valdalea-partie-2026-11-26.json ». */
export const gameFileName = (at: Date): string => `${GAME}-partie-${dayOf(at)}.json`;

/** Le contenu du fichier : la partie, la version du jeu qui l'écrit, et le jour. Lisible à l'œil, pour un signalement. */
export function writeGameFile(state: GameState, from: { version: string; at: Date }): string {
  return `${JSON.stringify({ jeu: GAME, version: from.version, date: dayOf(from.at), partie: state }, null, 2)}\n`;
}

export type GameFileResult =
  | {
      ok: true;
      state: GameState;
      /** Le jour où le fichier a été écrit (AAAA-MM-JJ), s'il le dit. */
      date: string | null;
    }
  | {
      ok: false;
      /** `invalide` : ce n'est pas une partie de ce jeu, ou le fichier est abîmé. `recent` : elle vient d'une version plus récente du jeu. */
      reason: 'invalide' | 'recent';
    };

/**
 * Relit le contenu d'un fichier. Sont acceptés : un fichier écrit par `writeGameFile`, et une partie telle que le
 * navigateur l'enregistre (ce que gardent les tests, dans `tests/sauvegardes`). Tout le reste est refusé.
 */
export function readGameFile(text: string, context: LoadContext): GameFileResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'invalide' };
  }
  if (!isRecord(data)) return { ok: false, reason: 'invalide' };

  const wrapped = 'jeu' in data;
  if (wrapped && data.jeu !== GAME) return { ok: false, reason: 'invalide' };
  const saved = wrapped ? data.partie : data;
  // Une partie d'une version à venir : la relire à moitié la fausserait.
  if (isRecord(saved) && typeof saved.version === 'number' && saved.version > SAVE_VERSION) return { ok: false, reason: 'recent' };

  const state = readGame(saved, context);
  if (!state) return { ok: false, reason: 'invalide' };
  const date = wrapped && typeof data.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(data.date) && !Number.isNaN(Date.parse(data.date)) ? data.date : null;
  return { ok: true, state, date };
}

/**
 * Une partie reprise d'un fichier remplace celle du navigateur. Elle apporte la partie, pas les réglages : ceux de
 * ce navigateur restent (les animations, le zoom, le son, la manette), comme après « Tout recommencer ». Deux
 * exceptions : la carte de risque posée sur le plan, qui tient à la partie ; et la mesure d'audience, qui reste
 * coupée si elle l'était ici ou dans la partie reprise.
 */
export function adoptGame(imported: GameState, current: Settings): GameState {
  return { ...imported, settings: { ...current, hazardLayer: imported.settings.hazardLayer, stats: current.stats && imported.settings.stats } };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
