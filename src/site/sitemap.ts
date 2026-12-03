// Ce module est lu aussi par la configuration de Vite, que Node charge tel quel : ses imports portent leur extension.
import { CREDITS } from '../content/credits.ts';
import { PRERELEASE } from '../content/nouveautes.ts';
import type { SitePage } from './layout.ts';

/**
 * Ce que le site dit aux moteurs de recherche : le plan du site (`sitemap.xml`), et `robots.txt`, qui laisse tout
 * explorer et donne l'adresse du plan. Les deux sont écrits à la construction (`vite.config.ts`), d'après la liste
 * des pages de `credits.ts` : une page ajoutée y figure d'elle-même. Sans DOM : du texte.
 */

/**
 * Les adresses du plan du site : l'accueil, le jeu, et les pages qui se lisent sans lancer de partie. Le guide du
 * testeur n'y est que pendant une préversion, comme le lien qui y mène depuis le menu.
 */
export function sitemapUrls(prerelease = PRERELEASE): string[] {
  const pages = (Object.keys(CREDITS.pages) as SitePage[]).filter((page) => prerelease || page !== 'guide');
  const paths = [CREDITS.pages.home.path, CREDITS.gamePath, ...pages.filter((page) => page !== 'home').map((page) => CREDITS.pages[page].path)];
  return paths.map((path) => `${CREDITS.site}/${path}`);
}

export function sitemapXml(prerelease = PRERELEASE): string {
  const entries = sitemapUrls(prerelease).map((url) => `  <url>\n    <loc>${url}</loc>\n  </url>`);
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...entries, '</urlset>', ''].join('\n');
}

export function robotsTxt(): string {
  return ["# Val-d'Aléa : tout le site peut être exploré.", 'User-agent: *', 'Allow: /', '', `Sitemap: ${CREDITS.site}/sitemap.xml`, ''].join('\n');
}
