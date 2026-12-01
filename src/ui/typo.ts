/**
 * Espaces insécables de la typographie française : à l'intérieur des guillemets, et devant les deux-points, le
 * point-virgule, le point d'interrogation et le point d'exclamation. Sans elles, un guillemet ou un signe peut rester
 * seul en bout ou en début de ligne.
 *
 * Les textes du jeu et des pages s'écrivent avec des espaces ordinaires : c'est l'affichage qui pose les insécables.
 * Dans le jeu, `h` et `setText` (`ui/dom`) ; dans les pages, la construction du site (`vite.config.ts`).
 */

const NBSP = ' ';

/** L'espace qui suit un guillemet ouvrant, ou celle qui précède un guillemet fermant ou un signe de ponctuation haute. */
const SPACE = /« | (?=[»:;?!])/g;

/** Le même texte, avec ses espaces insécables. */
export function typo(text: string): string {
  return text.replace(SPACE, (found) => (found.length === 2 ? `«${NBSP}` : NBSP));
}

/** Les balises et les commentaires d'une page : entre eux, du texte. */
const TAG = /<!--[\s\S]*?-->|<[^>]*>/g;
/** Les éléments dont le contenu n'est pas du texte à lire, ou se lit tel qu'il est écrit. */
const RAW = /^<(script|style|pre|code|textarea)\b/i;

/**
 * Une page HTML, avec ses espaces insécables : seul le texte est touché, ni les balises et leurs attributs, ni les
 * scripts, ni les styles, ni le code cité.
 */
export function typoHtml(html: string): string {
  let out = '';
  let last = 0;
  /** L'élément au contenu laissé tel quel dans lequel on se trouve. */
  let raw: string | null = null;
  for (const tag of html.matchAll(TAG)) {
    const text = html.slice(last, tag.index);
    out += (raw ? text : typo(text)) + tag[0];
    last = tag.index + tag[0].length;
    if (raw) {
      if (tag[0].toLowerCase().startsWith(`</${raw}`)) raw = null;
    } else {
      raw = RAW.exec(tag[0])?.[1].toLowerCase() ?? null;
    }
  }
  const rest = html.slice(last);
  return out + (raw ? rest : typo(rest));
}
