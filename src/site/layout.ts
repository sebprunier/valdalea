// Ce module est lu aussi par la configuration de Vite, que Node charge tel quel : ses imports portent leur extension.
import { CREDITS } from '../content/credits.ts';
import { CURRENT_VERSION, currentRelease, PRERELEASE } from '../content/nouveautes.ts';

/**
 * L'en-tête et le pied de page du site, écrits une seule fois : la page d'accueil, le guide du testeur, la page des
 * communes et des enseignants, le kit presse, les mentions légales et la déclaration d'accessibilité portent les mêmes, posés à la construction du site (`vite.config.ts`) à
 * la place de deux repères. Le jeu, lui, a sa propre barre. Chaque page, et le jeu, y reçoit aussi son aperçu de partage.
 *
 * Ce qui tient à la bêta (la mention à côté du nom, le lien vers le guide du testeur) suit la version du jeu, et
 * disparaît à sa sortie. Sans DOM : du texte.
 */

/** Les pages qui portent l'en-tête et le pied de page communs. */
export type SitePage = keyof typeof CREDITS.pages;

/** Les repères que chaque page porte à la place de son en-tête et de son pied de page. */
export const HEADER_MARK = '<!--site:entete-->';
export const FOOTER_MARK = '<!--site:pied-->';
/** Le repère, dans le `<head>` de chaque page et du jeu, à la place de son aperçu de partage. */
export const PREVIEW_MARK = '<!--site:apercu-->';

/** L'image d'aperçu de partage, la même pour toutes les pages (`public/apercu.png`), et ses dimensions. */
export const PREVIEW_IMAGE = { url: `${CREDITS.site}/apercu.png`, file: 'public/apercu.png', width: 1280, height: 640 };

/**
 * Les pages publiées : toutes, sauf le guide du testeur hors préversion. Il ne parle qu'aux testeurs (ce qu'il faut
 * essayer avant la sortie, les problèmes connus) : une version publiée ne le construit pas, et rien n'y mène ; il
 * revient avec la préversion suivante.
 */
export function publishedPages(prerelease = PRERELEASE): SitePage[] {
  return (Object.keys(CREDITS.pages) as SitePage[]).filter((page) => prerelease || page !== 'guide');
}

/** Le fichier de chaque page, depuis la racine du site : « guide-du-testeur/index.html ». */
export const pageFile = (page: SitePage): string => `${CREDITS.pages[page].path}index.html`;
export const GAME_FILE = `${CREDITS.gamePath}index.html`;

const BETA = PRERELEASE;
/** Le nom de la version, pour les joueurs : « Préversion 1 ». */
const RELEASE = currentRelease()?.nom ?? `Version ${CURRENT_VERSION}`;

/** Le blason imaginaire de la commune, celui de la couverture du DICRIM : la falaise, la forêt et la rivière. */
const EMBLEM_SHAPES = [
  '<path d="M8 8h104v70c0 30-22 46-52 56C30 124 8 108 8 78z" fill="#fbf8f1" stroke="#1b2733" stroke-width="5"/>',
  '<path d="M14 78V44l22-22 14 20 8-10 14 18v28z" fill="#aaa094" stroke="#1b2733" stroke-width="3" stroke-linejoin="round"/>',
  '<path d="M78 76V40l12-18 12 18v36z" fill="#6f9f5c" stroke="#1b2733" stroke-width="3" stroke-linejoin="round"/>',
  '<path d="M12 84q12-9 24 0t24 0 24 0 24 0v8q-12 9-24 0t-24 0-24 0-24 0z" fill="#a3cfe8" stroke="#1b2733" stroke-width="3"/>',
  '<path d="M22 106q10-7 19 0t19 0 19 0 19 0" fill="none" stroke="#2c6a92" stroke-width="3" stroke-linecap="round"/>',
].join('');
const EMBLEM = `<svg class="site-header__emblem" viewBox="0 0 120 140" aria-hidden="true" focusable="false">${EMBLEM_SHAPES}</svg>`;

/** Le blason, en fichier SVG à part : celui du kit presse (`public/presse/`, écrit par `npm run captures -- presse`). */
export function emblemFile(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 140" width="480" height="560"><title>Blason de Val-d'Aléa</title>${EMBLEM_SHAPES}</svg>\n`;
}

/** Le chemin de la racine du site depuis une page : la page d'accueil y est, les autres sont un dossier plus bas. */
const rootFrom = (page: SitePage): string => (CREDITS.pages[page].path === '' ? './' : '../');

/** Un lien vers une page du site ; celui de la page où l'on est le dit (`aria-current`). */
function pageLink(from: SitePage, to: SitePage, label: string): string {
  return `<a href="${rootFrom(from)}${CREDITS.pages[to].path}"${from === to ? ' aria-current="page"' : ''}>${label}</a>`;
}

/**
 * Le lien d'évitement et la barre du haut : le nom du jeu, la mention de la bêta, le menu (l'accueil, le guide du
 * testeur pendant une préversion, la page des communes et des enseignants), et le bouton « Jouer ».
 */
export function siteHeader(page: SitePage): string {
  const root = rootFrom(page);
  const menu = [
    pageLink(page, 'home', 'Accueil'),
    ...(BETA ? [pageLink(page, 'guide', CREDITS.pages.guide.label)] : []),
    pageLink(page, 'groups', 'Communes et enseignants'),
    `<a class="site-header__play" href="${root}${CREDITS.gamePath}">Jouer</a>`,
  ];
  return [
    '<a class="skip-link" href="#contenu">Aller au contenu</a>',
    '<header class="site-header">',
    '  <div class="site-header__inner">',
    '    <p class="site-header__brand">',
    `      <a href="${root}">${EMBLEM}${CREDITS.name}</a>`,
    ...(BETA ? [`      <span class="site-header__beta">${RELEASE}</span>`] : []),
    '    </p>',
    '    <nav class="site-header__nav" aria-label="Menu du site">',
    '      <ul>',
    ...menu.map((link) => `        <li>${link}</li>`),
    '      </ul>',
    '    </nav>',
    '  </div>',
    '</header>',
  ].join('\n');
}

/** Le pied de page : toutes les pages du site, puis qui a fait le jeu, où est son code, où écrire, et la version en ligne. */
export function siteFooter(page: SitePage): string {
  const root = rootFrom(page);
  const links = [
    pageLink(page, 'home', 'Accueil'),
    `<a href="${root}${CREDITS.gamePath}">Jouer à ${CREDITS.name}</a>`,
    ...(BETA ? [pageLink(page, 'guide', CREDITS.pages.guide.label)] : []),
    pageLink(page, 'groups', CREDITS.pages.groups.label),
    pageLink(page, 'press', CREDITS.pages.press.label),
    pageLink(page, 'legal', CREDITS.pages.legal.label),
    pageLink(page, 'accessibility', CREDITS.pages.accessibility.label),
  ];
  return [
    '<footer class="site-footer">',
    '  <div class="site-footer__inner">',
    '    <nav aria-label="Pages du site">',
    '      <ul class="site-footer__links">',
    ...links.map((link) => `        <li>${link}</li>`),
    '      </ul>',
    '    </nav>',
    `    <p>${CREDITS.name}, un jeu libre de <a href="${CREDITS.authorUrl}">${CREDITS.author}</a>. <a href="${CREDITS.repository}">Code source, sur GitHub</a>. Contact : <a href="mailto:${CREDITS.contact}">${CREDITS.contact}</a>.</p>`,
    `    <p class="site-footer__fine">Projet indépendant, sans lien avec les services de l'État. ${RELEASE === `Version ${CURRENT_VERSION}` ? RELEASE : `${RELEASE} (version ${CURRENT_VERSION})`}.</p>`,
    '  </div>',
    '</footer>',
  ].join('\n');
}

/**
 * L'aperçu affiché quand le lien d'une page est partagé (réseaux sociaux, messageries) : Open Graph, et la grande
 * image pour X. Tiré de ce que la page dit déjà d'elle-même, son titre, sa description et son adresse canonique, qui
 * restent ainsi la seule source ; l'image est celle du site. Une page à qui l'un des trois manque ne se construit pas.
 */
export function sharePreview(html: string, file: string): string {
  const found = (pattern: RegExp, what: string): string => {
    const value = pattern.exec(html)?.[1]?.trim();
    if (!value) throw new Error(`${file} : il manque ${what}, d'où l'aperçu de partage est tiré.`);
    return value.replaceAll('"', '&quot;');
  };
  const title = found(/<title>([^<]*)<\/title>/, 'le titre (<title>)');
  const description = found(/<meta\s+name="description"\s+content="([^"]*)"/, 'la description (<meta name="description">)');
  const url = found(/<link\s+rel="canonical"\s+href="([^"]*)"/, 'l’adresse canonique (<link rel="canonical">)');
  return [
    '<meta property="og:type" content="website" />',
    '<meta property="og:locale" content="fr_FR" />',
    `<meta property="og:site_name" content="${CREDITS.name}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${PREVIEW_IMAGE.url}" />`,
    `<meta property="og:image:width" content="${PREVIEW_IMAGE.width}" />`,
    `<meta property="og:image:height" content="${PREVIEW_IMAGE.height}" />`,
    `<meta property="og:image:alt" content="Le plan de ${CREDITS.name} : la rivière, le pont et les maisons du Bas-Bourg, avec le titre du jeu." />`,
    '<meta name="twitter:card" content="summary_large_image" />',
  ].join('\n');
}

/** La page du site que construit ce fichier (« /mentions-legales/index.html ») ; `null` pour le jeu, ou un fichier inconnu. */
export function sitePageOf(file: string): SitePage | null {
  const path = file.replace(/^\/+/, '');
  return (Object.keys(CREDITS.pages) as SitePage[]).find((page) => pageFile(page) === path) ?? null;
}

/**
 * La page, avec son aperçu de partage, son en-tête et son pied de page à la place de ses repères ; le jeu ne reçoit
 * que son aperçu, il a sa propre barre. Un autre fichier ne change pas.
 */
export function layout(html: string, file: string): string {
  const page = sitePageOf(file);
  const game = file.replace(/^\/+/, '') === GAME_FILE;
  if (page === null && !game) return html;
  // Les repères gardent leur retrait : chaque ligne posée le reprend.
  const place = (source: string, mark: string, block: string): string => source.replace(new RegExp(`^([ \\t]*)${mark}`, 'm'), (_found, indent: string) => block.replace(/^/gm, indent));
  const withPreview = place(html, PREVIEW_MARK, sharePreview(html, file));
  if (page === null) return withPreview;
  return place(place(withPreview, HEADER_MARK, siteHeader(page)), FOOTER_MARK, siteFooter(page));
}
