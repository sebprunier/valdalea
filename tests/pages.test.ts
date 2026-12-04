import { describe, expect, it } from 'vitest';
import { CHAPTERS, LATER } from '../src/content/chapitres';
import { CREDITS } from '../src/content/credits';
import { CURRENT_VERSION, currentRelease } from '../src/content/nouveautes';
import { emblemFile, FOOTER_MARK, GAME_FILE, HEADER_MARK, layout, pageFile, PREVIEW_IMAGE, publishedPages, PREVIEW_MARK, sharePreview, siteFooter, siteHeader, sitePageOf, type SitePage } from '../src/site/layout';
import SOURCES from '../src/content/sources.json';
import config from '../vite.config';

// Les pages du site, telles qu'elles sont écrites : l'accueil, le jeu, et celles qui se lisent sans lancer de partie.
const sources = import.meta.glob<string>(['../index.html', '../jouer/index.html', '../guide-du-testeur/index.html', '../communes-et-enseignants/index.html', '../presse/index.html', '../mentions-legales/index.html', '../accessibilite/index.html'], {
  query: '?raw',
  import: 'default',
  eager: true,
});
const source = (file: string): string => sources[`../${file}`];
/** Les fichiers du kit presse, publiés tels quels (public/presse/), et le blason tel qu'il y est écrit. */
const PRESS_FILES = Object.keys(import.meta.glob('../public/presse/*', { query: '?url', import: 'default', eager: true })).map((path) => path.replace('../public/presse/', ''));
const EMBLEM_FILE = Object.values(import.meta.glob<string>('../public/presse/val-d-alea-blason.svg', { query: '?raw', import: 'default', eager: true }))[0];

const PAGES = Object.keys(CREDITS.pages) as SitePage[];
/** Les pages telles qu'elles sont publiées : avec leur aperçu de partage, l'en-tête et le pied de page du site. */
const published = Object.fromEntries(PAGES.map((page) => [page, layout(source(pageFile(page)), pageFile(page))])) as Record<SitePage, string>;
const { home, guide, groups, press, legal, accessibility } = published;
/** Le jeu, tel qu'il est publié : avec son aperçu de partage, et sa propre barre. */
const game = layout(source(GAME_FILE), GAME_FILE);

/** La version en cours est une version de test. */
const BETA = CURRENT_VERSION.includes('-');

/** Les adresses des liens d'une page. */
const links = (html: string): string[] => [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((match) => match[1]);
/** Une partie de la page, d'une balise ouvrante à sa balise fermante. */
const block = (html: string, tag: string): string => html.slice(html.indexOf(`<${tag}`), html.indexOf(`</${tag}>`) + tag.length + 3);

describe('adresses du site', () => {
  it('chaque page a son dossier : l’accueil à la racine, le jeu dans /jouer/', () => {
    const input = config.build?.rollupOptions?.input as Record<string, string>;
    expect(input).toEqual({
      jeu: 'jouer/index.html',
      accueil: 'index.html',
      // Le guide du testeur, seulement pendant une préversion.
      ...(BETA ? { 'guide-du-testeur': 'guide-du-testeur/index.html' } : {}),
      'communes-et-enseignants': 'communes-et-enseignants/index.html',
      presse: 'presse/index.html',
      'mentions-legales': 'mentions-legales/index.html',
      accessibilite: 'accessibilite/index.html',
    });
    for (const page of PAGES) expect(published[page], page).toContain(`<link rel="canonical" href="https://www.valdalea.fr/${CREDITS.pages[page].path}" />`);
    expect(game).toContain('<link rel="canonical" href="https://www.valdalea.fr/jouer/" />');
    // Le jeu se charge depuis sa page, pas depuis l'accueil, qui reste léger.
    expect(game).toContain('src="/src/main.ts"');
    expect(home).not.toContain('/src/main.ts');
    expect(home).toContain('src="/src/accueil.ts"');
  });

  it('aucune adresse ne porte d’extension', () => {
    for (const [name, html] of Object.entries({ ...published, game })) {
      for (const url of links(html)) expect(url, `${name} : ${url}`).not.toMatch(/\.html\b/);
      expect(html.match(/<link rel="canonical" href="([^"]+)"/)?.[1], name).toMatch(/\/$/);
    }
    for (const page of PAGES) expect(CREDITS.pages[page].url, page).not.toContain('.html');
  });

  it('du jeu, les pages du site sont un dossier plus haut', () => {
    expect(CREDITS.pages.home.url).toBe('../');
    expect(CREDITS.pages.guide.url).toBe('../guide-du-testeur/');
    expect(CREDITS.pages.legal.url).toBe('../mentions-legales/');
    expect(CREDITS.pages.accessibility.url).toBe('../accessibilite/');
    for (const page of PAGES) expect(CREDITS.pages[page].url, page).toBe(`../${CREDITS.pages[page].path}`);
  });

  it('publie le guide du testeur pendant une préversion seulement', () => {
    expect(publishedPages(true)).toEqual(PAGES);
    expect(publishedPages(false)).toEqual(PAGES.filter((page) => page !== 'guide'));
    expect(publishedPages()).toEqual(publishedPages(BETA));
  });

  it('les liens d’une page vers une autre partent du bon dossier, et mènent à une page publiée', () => {
    // De l'accueil : « ./ » ; des autres pages, un dossier plus bas : « ../ ».
    for (const page of publishedPages()) {
      const prefix = page === 'home' ? './' : '../';
      const internal = links(published[page]).filter((url) => !/^(https?:|mailto:|#)/.test(url));
      expect(internal.length, page).toBeGreaterThan(4);
      for (const url of internal) expect(url.startsWith(prefix), `${page} : ${url}`).toBe(true);
      // Et chacun mène à une page qui existe.
      // Les pages du site, et les fichiers du kit presse, à télécharger.
      const known = new Set([prefix, `${prefix}${CREDITS.gamePath}`, ...publishedPages().map((to) => `${prefix}${CREDITS.pages[to].path}`), ...PRESS_FILES.map((file) => `${prefix}${CREDITS.pages.press.path}${file}`)]);
      for (const url of internal) expect(known.has(url.replace(/#.*$/, '')), `${page} : ${url}`).toBe(true);
    }
  });

  it('chaque page, et le jeu, ont leur aperçu de partage, tiré de leur titre, de leur description et de leur adresse', () => {
    const meta = (html: string, property: string): string[] => [...html.matchAll(new RegExp(`<meta (?:property|name)="${property}" content="([^"]*)" />`, 'g'))].map((match) => match[1]);
    for (const [name, file, html] of [...PAGES.map((page) => [page, pageFile(page), published[page]]), ['game', GAME_FILE, game]]) {
      // Écrit une seule fois, à la construction : la page n'en porte que le repère.
      const written = source(file);
      expect(written.split(PREVIEW_MARK), name).toHaveLength(2);
      expect(written, name).not.toMatch(/og:|twitter:/);
      expect(html, name).not.toContain(PREVIEW_MARK);
      // Une seule fois chaque balise, et ce que la page dit d'elle-même.
      expect(meta(html, 'og:title'), name).toEqual([html.match(/<title>([^<]*)<\/title>/)?.[1]]);
      expect(meta(html, 'og:description'), name).toEqual([html.match(/<meta\s+name="description"\s+content="([^"]*)"/)?.[1]]);
      expect(meta(html, 'og:description')[0]?.length, name).toBeGreaterThan(50);
      expect(meta(html, 'og:url'), name).toEqual([html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]]);
      expect(meta(html, 'og:image'), name).toEqual(['https://www.valdalea.fr/apercu.png']);
      expect(meta(html, 'og:image:alt')[0], name).toMatch(/\S{3,}/);
      expect(meta(html, 'og:locale'), name).toEqual(['fr_FR']);
      expect(meta(html, 'twitter:card'), name).toEqual(['summary_large_image']);
    }
    expect(meta(home, 'og:url')).toEqual(['https://www.valdalea.fr/']);
    expect(meta(game, 'og:url')).toEqual(['https://www.valdalea.fr/jouer/']);
  });

  it('l’image d’aperçu a les dimensions que les pages annoncent', () => {
    const [image] = Object.values(import.meta.glob<string>('../public/apercu.png', { query: '?inline', import: 'default', eager: true }));
    expect(`public/apercu.png`).toBe(PREVIEW_IMAGE.file);
    const png = new DataView(Uint8Array.from(atob(image.split(',')[1]), (char) => char.charCodeAt(0)).buffer);
    // La largeur et la hauteur d'un PNG sont dans son en-tête, aux octets 16 à 23.
    expect([png.getUint32(16), png.getUint32(20)]).toEqual([PREVIEW_IMAGE.width, PREVIEW_IMAGE.height]);
  });

  it('une page sans titre, sans description ou sans adresse canonique ne se construit pas', () => {
    const page = '<title>Une page</title><meta name="description" content="Ce qu’elle dit." /><link rel="canonical" href="https://www.valdalea.fr/une-page/" />';
    expect(sharePreview(page, 'une-page/index.html')).toContain('<meta property="og:title" content="Une page" />');
    expect(() => sharePreview(page.replace(/<title>.*<\/title>/, ''), 'une-page/index.html')).toThrow(/titre/);
    expect(() => sharePreview(page.replace(/<meta name="description"[^>]*>/, ''), 'une-page/index.html')).toThrow(/description/);
    expect(() => sharePreview(page.replace(/<link rel="canonical"[^>]*>/, ''), 'une-page/index.html')).toThrow(/canonique/);
  });
});

describe('en-tête et pied de page du site', () => {
  it('chaque page porte ses deux repères, et ils laissent la place à l’en-tête et au pied de page', () => {
    for (const page of PAGES) {
      const written = source(pageFile(page));
      expect(written.split(HEADER_MARK), page).toHaveLength(2);
      expect(written.split(FOOTER_MARK), page).toHaveLength(2);
      // Aucune page n'écrit les siens à la main.
      expect(written, page).not.toMatch(/<header\b|<footer\b|class="skip-link"/);
      expect(published[page], page).not.toContain('<!--site:');
      expect(published[page].match(/<header class="site-header">/g), page).toHaveLength(1);
      expect(published[page].match(/<footer class="site-footer">/g), page).toHaveLength(1);
      // L'en-tête vient avant le contenu, le pied de page après.
      expect(published[page].indexOf('<header'), page).toBeLessThan(published[page].indexOf('<main'));
      expect(published[page].indexOf('</main>'), page).toBeLessThan(published[page].indexOf('<footer'));
    }
  });

  it('sont les mêmes sur toutes les pages, à la page courante et au dossier près', () => {
    const neutral = (html: string): string => html.replaceAll(' aria-current="page"', '').replaceAll('href="../', 'href="./').replace(/^\s+/gm, '');
    for (const page of PAGES) {
      expect(neutral(block(published[page], 'header')), page).toBe(neutral(block(home, 'header')));
      expect(neutral(block(published[page], 'footer')), page).toBe(neutral(block(home, 'footer')));
    }
  });

  it('l’en-tête : le lien d’évitement, le nom du jeu qui mène à l’accueil, le menu et le bouton « Jouer »', () => {
    expect(siteHeader('home').startsWith('<a class="skip-link" href="#contenu">Aller au contenu</a>')).toBe(true);
    expect(links(siteHeader('home'))).toEqual(['#contenu', './', './', ...(BETA ? ['./guide-du-testeur/'] : []), './communes-et-enseignants/', './jouer/']);
    expect(links(siteHeader('legal'))).toEqual(['#contenu', '../', '../', ...(BETA ? ['../guide-du-testeur/'] : []), '../communes-et-enseignants/', '../jouer/']);
    expect(siteHeader('groups')).toContain('<a href="../communes-et-enseignants/" aria-current="page">Communes et enseignants</a>');
    expect(siteHeader('home')).toContain(`</svg>${CREDITS.name}</a>`);
    expect(siteHeader('home')).toContain('<nav class="site-header__nav" aria-label="Menu du site">');
    expect(siteHeader('home')).toMatch(/<a class="site-header__play" href="\.\/jouer\/">Jouer<\/a>/);
    // Le blason est décoratif.
    expect(siteHeader('home')).toContain('<svg class="site-header__emblem" viewBox="0 0 120 140" aria-hidden="true" focusable="false">');
  });

  it('dit sur quelle page on est', () => {
    expect(siteHeader('home')).toContain('<a href="./" aria-current="page">Accueil</a>');
    expect(siteHeader('legal')).toContain('<a href="../">Accueil</a>');
    expect(siteHeader('legal')).not.toContain('aria-current');
    expect(siteFooter('legal')).toContain(`<a href="../mentions-legales/" aria-current="page">${CREDITS.pages.legal.label}</a>`);
    expect(siteFooter('accessibility').match(/aria-current="page"/g)).toHaveLength(1);
    if (BETA) expect(siteHeader('guide')).toContain(`<a href="../guide-du-testeur/" aria-current="page">${CREDITS.pages.guide.label}</a>`);
  });

  it('pendant la bêta, l’en-tête le dit et le menu mène au guide du testeur ; à la sortie, ni l’un ni l’autre', () => {
    for (const page of PAGES) {
      expect(siteHeader(page).includes('site-header__beta'), page).toBe(BETA);
      expect(siteHeader(page).includes(CREDITS.pages.guide.path), page).toBe(BETA);
      expect(siteFooter(page).includes(CREDITS.pages.guide.path), page).toBe(BETA);
    }
    if (BETA) expect(siteHeader('home')).toContain(`<span class="site-header__beta">${currentRelease()?.nom}</span>`);
  });

  it('le pied de page mène à toutes les pages, nomme l’auteur avec son site, le code source, le contact et la version', () => {
    const footer = siteFooter('home');
    for (const page of PAGES.filter((entry) => BETA || entry !== 'guide')) expect(links(footer), page).toContain(`./${CREDITS.pages[page].path}`);
    expect(links(footer)).toContain('./jouer/');
    // La mention que le RGAA demande d'afficher sur chaque page.
    expect(footer).toContain(`>${CREDITS.pages.accessibility.label}</a>`);
    expect(footer).toContain(`<a href="${CREDITS.authorUrl}">${CREDITS.author}</a>`);
    expect(footer).toContain(`<a href="${CREDITS.repository}">`);
    expect(footer).toContain(`<a href="mailto:${CREDITS.contact}">${CREDITS.contact}</a>`);
    expect(footer).toContain("sans lien avec les services de l'État");
    expect(footer).toContain(CURRENT_VERSION);
  });

  it('le jeu garde sa propre barre', () => {
    expect(game).not.toContain('<!--site:');
    expect(game).not.toContain('site-header');
    expect(game).not.toContain('site-footer');
    expect(sitePageOf('/jouer/index.html')).toBeNull();
    expect(sitePageOf('/index.html')).toBe('home');
    expect(sitePageOf('/mentions-legales/index.html')).toBe('legal');
    expect(sitePageOf('accessibilite/index.html')).toBe('accessibility');
  });
});

describe('auteur', () => {
  it('son nom mène à son site, partout où il est cité', () => {
    expect(CREDITS.authorUrl).toBe('https://sebprunier.com');
    expect(home).toContain(`Un jeu de <a href="${CREDITS.authorUrl}">${CREDITS.author}</a>.`);
    expect(legal).toContain(`<a href="${CREDITS.authorUrl}">sebprunier.com</a>`);
    for (const page of PAGES) expect(links(published[page]), page).toContain(CREDITS.authorUrl);
  });
});

describe('page d’accueil', () => {
  it('est en français, avec son titre, un lien d’évitement, et se lit sans script', () => {
    expect(home).toContain('<html lang="fr">');
    expect(home).toContain("<title>Val-d'Aléa — un jeu pour se préparer aux risques majeurs</title>");
    expect(home).toContain('href="#contenu"');
    expect(home).toContain('<main id="contenu"');
    expect(home.match(/<h1\b/g)).toHaveLength(1);
    // Un seul script, à la fin : il ne fait que changer le libellé du bouton et compter la visite.
    expect(home.match(/<script\b/g)).toHaveLength(1);
    // Chaque image a son texte de remplacement et ses dimensions : la page ne saute pas pendant le chargement.
    const images = home.match(/<img\b[^>]*>/g) ?? [];
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      expect(image).toMatch(/\balt="[^"]{20,}"/);
      expect(image).toMatch(/\bwidth="\d+" height="\d+"/);
    }
  });

  it('mène au jeu d’un clic, dès le haut de la page', () => {
    // Toujours « Jouer » : c'est le jeu, à son ouverture, qui propose de continuer une partie.
    const play = home.match(/<a class="cta" href="\.\/jouer\/">Jouer<\/a>/g) ?? [];
    expect(play.length).toBeGreaterThanOrEqual(1);
    // Le premier bouton vient avant toute image et tout autre lien du contenu.
    const content = home.slice(home.indexOf('<main'));
    expect(content.indexOf('class="cta"')).toBeLessThan(content.indexOf('<img'));
    expect(links(content)[0]).toBe('./jouer/');
    // Pas de redirection automatique vers le jeu.
    expect(home).not.toMatch(/http-equiv="refresh"/i);
  });

  it('montre le jeu en mouvement, sans gêner ceux qui n’en veulent pas', () => {
    const video = home.match(/<video\b[^>]*>/)?.[0] ?? '';
    // Sans son, en boucle, à sa place sur un téléphone, et rien de téléchargé avant qu'elle ne se lance.
    for (const attribute of [' src="/src/assets/accueil/bande-annonce.mp4"', ' muted', ' loop', ' playsinline', ' preload="none"', ' width="1280" height="800"', ' poster="/src/assets/accueil/bande-annonce.webp"']) {
      expect(video, attribute).toContain(attribute);
    }
    // Elle ne se lance jamais d'elle-même sans le script, qui tient compte des animations réduites (site/trailer).
    expect(video).not.toMatch(/\b(autoplay|controls)\b/);
    // Un bouton l'arrête ; le script le montre.
    const figure = home.slice(home.indexOf('<figure class="hero__media">'), home.indexOf('</figure>'));
    expect(figure).toMatch(/<button type="button" class="hero__toggle" data-bande-annonce-bouton hidden>/);
    // Ce qu'elle montre est dit en texte.
    const describedBy = /aria-describedby="([^"]+)"/.exec(video)?.[1];
    const description = home.match(new RegExp(`id="${describedBy}">([^<]+)<`))?.[1] ?? '';
    for (const word of ['sans son', 'Follette', 'feu', 'nuage toxique']) expect(description, word).toContain(word);
  });

  it('présente les chapitres jouables, tels que le jeu les nomme, et annonce les autres risques', () => {
    for (const chapter of CHAPTERS.filter((entry) => entry.playable)) {
      expect(home, chapter.title).toContain(`<h3>${chapter.title}</h3>`);
      expect(home, chapter.risk).toContain(`<p class="chapter__risk">${chapter.risk}</p>`);
    }
    for (const risk of LATER) expect(home.toLowerCase(), risk).toContain(risk.toLowerCase());
  });

  it('dit d’où viennent les consignes, que le projet est indépendant, et à qui écrire', () => {
    const content = block(home, 'main');
    expect(content).toContain('En cas de doute, la source officielle fait foi.');
    expect(content).toContain("sans lien avec les services de l'État");
    expect(content).toContain(`mailto:${CREDITS.contact}`);
    expect(content).toContain(CREDITS.repository);
  });

  it('mène aux autres pages, par son texte aussi', () => {
    const content = block(home, 'main');
    for (const url of [...(BETA ? ['./guide-du-testeur/'] : []), './communes-et-enseignants/', './accessibilite/', './mentions-legales/#donnees']) expect(links(content)).toContain(url);
  });

  it('se termine par où écrire, et un dernier bouton « Jouer »', () => {
    expect(links(block(home, 'main')).slice(-2)).toEqual([`mailto:${CREDITS.contact}`, './jouer/']);
  });
});

describe('pages hors du jeu', () => {
  it('sont en français, avec un titre, leur contenu sous le lien d’évitement, et le chemin du jeu', () => {
    for (const html of [legal, accessibility, guide]) {
      expect(html).toContain('<html lang="fr">');
      expect(html).toMatch(/<title>[^<]+ — Val-d'Aléa<\/title>/);
      expect(html).toContain('href="#contenu"');
      expect(html).toContain('<main id="contenu"');
      expect(block(html, 'main')).toContain('<a href="../jouer/">Revenir au jeu</a>');
      expect(html).toContain(`mailto:${CREDITS.contact}`);
    }
  });

  it('les mentions légales nomment l’éditeur, le directeur de la publication et l’hébergeur', () => {
    expect(legal).toContain('édité à titre personnel et non professionnel par Sébastien Prunier, directeur de la publication');
    expect(legal).toContain('GitHub, Inc.');
    expect(legal).toContain('88 Colin P. Kelly Jr. Street, San Francisco, CA 94107');
  });

  it('les données personnelles disent ce que le jeu garde, ce que garde l’hébergeur, ce que deviennent les courriels, et les droits', () => {
    expect(legal).toContain('Elle n\'est envoyée nulle part');
    expect(legal).toContain('enregistre l\'adresse IP');
    expect(legal).toContain('supprimés au plus tard deux ans');
    expect(legal).toContain('https://www.cnil.fr/');
    // La mesure d'audience, décrite là où le réglage du jeu renvoie (#mesure) : le service, et comment la couper.
    expect(legal).toContain('<h3 id="mesure">');
    expect(legal).toContain('GoatCounter');
    expect(legal).toContain('« Mesure d\'audience anonyme »');
    expect(legal).toContain('Do Not Track');
    // Ce que le jeu et la page d'accueil y renvoient existe.
    expect(legal).toContain('<h2 id="donnees">');
  });

  it('la déclaration d’accessibilité dit « non conforme », faute d’audit, et comment signaler une difficulté', () => {
    expect(accessibility).toContain('Val-d\'Aléa est non conforme avec le RGAA');
    expect(accessibility).toContain('aucun audit de conformité');
    // L'audit n'est pas fait : la déclaration ne promet pas de date, elle mène à l'issue qui le suit.
    expect(accessibility).not.toContain('avant la sortie');
    expect(links(accessibility)).toContain(`${CREDITS.repository}/issues/3`);
    expect(accessibility).toContain('Signaler une difficulté');
  });

  it('la page des communes et des enseignants dit comment jouer à plusieurs, et comment prendre contact', () => {
    expect(groups).toContain('<html lang="fr">');
    expect(groups).toContain("<title>Pour les communes et les enseignants — Val-d'Aléa</title>");
    expect(groups).toContain('<main id="contenu"');
    for (const anchor of ['seance', 'discussion', 'ressources', 'communes', 'enseignants']) expect(groups, anchor).toContain(`<h2 id="${anchor}">`);
    const content = block(groups, 'main');
    expect(content).toContain('<a href="../jouer/">Ouvrir le jeu</a>');
    // Le contact, pour une version de la commune comme pour les écoliers.
    expect(content.match(new RegExp(`<a href="mailto:${CREDITS.contact}">`, 'g'))).toHaveLength(2);
    // Des ressources officielles, en français, sans traceur.
    expect(links(content).filter((url) => url.startsWith('https://'))).not.toHaveLength(0);
    for (const url of links(content).filter((url) => url.startsWith('https://'))) expect(url, url).toMatch(/^https:\/\/[a-z.-]+\.gouv\.fr\//);
  });

  it('le kit presse donne de quoi écrire, illustrer et citer, et chaque fichier qu’il propose existe', () => {
    expect(press).toContain("<title>Kit presse — Val-d'Aléa</title>");
    for (const anchor of ['presentation', 'chiffres', 'images', 'video', 'blason', 'reutiliser', 'contact']) expect(press, anchor).toContain(`<h2 id="${anchor}">`);
    const content = block(press, 'main');
    // Les fichiers à télécharger sont dans public/presse/, publiés tels quels.
    const downloads = [...content.matchAll(/<a href="\.\.\/presse\/([^"]+)" download>/g)].map((match) => match[1]);
    expect(downloads.length).toBeGreaterThanOrEqual(8);
    for (const file of downloads) expect(PRESS_FILES, file).toContain(file);
    // Les chiffres clés suivent le jeu : les sources citées, les décisions de crise.
    expect(content).toContain(`<li>${Object.keys(SOURCES).length} pages officielles citées ;</li>`);
    expect(content).toContain(`<li>${CHAPTERS.length * 6} décisions de crise,`);
    // Le blason à télécharger est celui du site.
    expect(EMBLEM_FILE).toBe(emblemFile());
    expect(content).toContain(`mailto:${CREDITS.contact}`);
    expect(content).toContain(CREDITS.authorUrl);
  });

  it('le guide du testeur dit quoi jouer, quoi essayer, quoi signaler et comment, et les problèmes connus', () => {
    for (const anchor of ['jouer', 'essayer', 'signaler', 'connus']) expect(guide, anchor).toContain(`<h2 id="${anchor}">`);
    // Les chapitres jouables, tels que le jeu les nomme.
    for (const title of ['La crue de la Follette', 'Le feu des Brandes', 'Le nuage des Vannes']) expect(guide).toContain(title);
    expect(guide).toContain('« Un problème est survenu »');
    expect(guide).toContain('../mentions-legales/#donnees');
    expect(guide).toContain('<a href="../jouer/">ouvrez le jeu</a>');
    expect(guide).toContain('<a href="../accessibilite/">');
  });
});
