import pkg from '../../package.json' with { type: 'json' };
import data from './nouveautes.json' with { type: 'json' };

/**
 * Les versions du jeu et ce qui change dans chacune, écrit pour les joueurs.
 *
 * Une seule source : la page Nouveautés du téléphone (dans Paramètres) l'affiche, et les
 * notes de chaque version publiée sur GitHub en sont tirées
 * (`scripts/version.mjs`). La plus récente en premier.
 */
export interface Release {
  /** Numéro, comme dans `package.json` : « 1.0.0-rc.1 ». */
  version: string;
  /** Nom donné aux joueurs : « Préversion 1 ». */
  nom: string;
  /** Date de publication, au format AAAA-MM-JJ ; `null` tant que la version est en préparation. */
  date: string | null;
  /** Ce qui change pour le joueur, en quelques phrases. */
  changements: string[];
}

export const RELEASES: readonly Release[] = data;

/** La version qui tourne : celle de `package.json`. */
export const CURRENT_VERSION: string = pkg.version;

/**
 * Une préversion (« 1.0.0-beta.1 », « 1.0.0-rc.1 ») : le site le dit, et mène au guide du testeur. Tout cela
 * disparaît de soi-même avec une version sans tiret.
 */
export const PRERELEASE = CURRENT_VERSION.includes('-');

/** La version qui tourne, telle que le journal la présente. */
export function currentRelease(): Release | undefined {
  return RELEASES.find((release) => release.version === CURRENT_VERSION);
}

/** « 4 décembre 2026 », à partir d'une date AAAA-MM-JJ. */
export function formatReleaseDate(date: string): string {
  return new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
}
