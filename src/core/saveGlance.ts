/**
 * Un coup d'œil à la partie enregistrée, pour la page d'accueil du site : y en a-t-il une, et la mesure d'audience
 * y est-elle coupée ? La page ne relit pas la partie (c'est le travail de `save`, dans le jeu) et n'y écrit rien :
 * ce module ne dépend de rien, pour qu'elle reste légère. Sans DOM.
 */

/** Où la partie est enregistrée, dans le navigateur. */
export const SAVE_KEY = 'valdalea:partie';
/**
 * Les clés d'avant : « jcrm » est le nom de code du projet à ses débuts (jusqu'à la version 0.2.0). Une partie
 * enregistrée sous l'une d'elles est reprise, puis rangée sous la nouvelle clé.
 */
export const LEGACY_SAVE_KEYS = ['jcrm:partie'] as const;

export interface SaveGlance {
  /** Une partie est enregistrée dans ce navigateur : le jeu proposera de la continuer. */
  exists: boolean;
  /** La mesure d'audience : vrai tant que le joueur ne l'a pas coupée dans les réglages du jeu. */
  stats: boolean;
}

const NONE: SaveGlance = { exists: false, stats: true };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** Ce que la partie enregistrée dit d'elle-même, sans la relire. Rien d'enregistré, ou rien de lisible : pas de partie. */
export function glanceAtSave(storage: Pick<Storage, 'getItem'>): SaveGlance {
  let data: unknown;
  try {
    const raw = [SAVE_KEY, ...LEGACY_SAVE_KEYS].map((key) => storage.getItem(key)).find((found) => found !== null);
    if (!raw) return NONE;
    data = JSON.parse(raw);
  } catch {
    // Stockage refusé par le navigateur, ou partie illisible.
    return NONE;
  }
  // Comme le jeu : une partie a une version et une position.
  if (!isRecord(data) || typeof data.version !== 'number' || !isRecord(data.player)) return NONE;
  return { exists: true, stats: !(isRecord(data.settings) && data.settings.stats === false) };
}
