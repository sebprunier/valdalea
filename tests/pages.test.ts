import { describe, expect, it } from 'vitest';
import { CHAPTERS, LATER } from '../src/content/chapitres';
import { CREDITS } from '../src/content/credits';
import { CURRENT_VERSION } from '../src/content/nouveautes';
import config from '../vite.config';

// Les pages du site, telles qu'elles sont publiées : l'accueil, le jeu, et celles qui se lisent sans lancer de partie.
const pages = import.meta.glob<string>(['../index.html', '../jouer/index.html', '../mentions-legales.html', '../accessibilite.html', '../guide-du-testeur.html'], { query: '?raw', import: 'default', eager: true });
const home = pages['../index.html'];
const game = pages['../jouer/index.html'];
const legal = pages['../mentions-legales.html'];
const accessibility = pages['../accessibilite.html'];
const guide = pages['../guide-du-testeur.html'];

/** Les adresses des liens d'une page. */
const links = (html: string): string[] => [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map((match) => match[1]);

describe('le jeu à sa propre adresse', () => {
  it('l’accueil est à la racine du site, le jeu dans /jouer/', () => {
    const input = config.build?.rollupOptions?.input as Record<string, string>;
    expect(input.accueil).toBe('index.html');
    expect(input.jeu).toBe('jouer/index.html');
    expect(home).toContain('<link rel="canonical" href="https://www.valdalea.fr/" />');
    expect(game).toContain('<link rel="canonical" href="https://www.valdalea.fr/jouer/" />');
    // Le jeu se charge depuis sa page, pas depuis l'accueil, qui reste léger.
    expect(game).toContain('src="/src/main.ts"');
    expect(home).not.toContain('/src/main.ts');
    expect(home).toContain('src="/src/accueil.ts"');
  });

  it('du jeu, les pages du site sont un dossier plus haut', () => {
    expect(CREDITS.pages.home.url).toBe('../');
    expect(CREDITS.pages.guide.url).toBe('../guide-du-testeur.html');
    expect(CREDITS.pages.legal.url).toBe('../mentions-legales.html');
    expect(CREDITS.pages.accessibility.url).toBe('../accessibilite.html');
  });

  it('les deux pages ont leur aperçu de partage, chacune à son adresse', () => {
    for (const [html, url] of [
      [home, 'https://www.valdalea.fr/'],
      [game, 'https://www.valdalea.fr/jouer/'],
    ]) {
      expect(html).toContain(`<meta property="og:url" content="${url}" />`);
      expect(html).toContain('<meta property="og:image" content="https://www.valdalea.fr/apercu.png" />');
      expect(html).toMatch(/<meta\s+name="description"\s+content="[^"]{50,}"/);
    }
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
    const play = home.match(/<a class="cta" href="\.\/jouer\/" data-jouer>Jouer<\/a>/g) ?? [];
    expect(play.length).toBeGreaterThanOrEqual(1);
    // Le premier bouton vient avant toute image et tout autre lien du contenu.
    const content = home.slice(home.indexOf('<main'));
    expect(content.indexOf('class="cta"')).toBeLessThan(content.indexOf('<img'));
    expect(links(content)[0]).toBe('./jouer/');
    // Pas de redirection automatique vers le jeu.
    expect(home).not.toMatch(/http-equiv="refresh"/i);
  });

  it('présente les chapitres jouables, tels que le jeu les nomme, et annonce les autres risques', () => {
    for (const chapter of CHAPTERS.filter((entry) => entry.playable)) {
      expect(home, chapter.title).toContain(`<h3>${chapter.title}</h3>`);
      expect(home, chapter.risk).toContain(`<p class="chapter__risk">${chapter.risk}</p>`);
    }
    for (const risk of LATER) expect(home.toLowerCase(), risk).toContain(risk.toLowerCase());
  });

  it('dit d’où viennent les consignes, que le projet est indépendant, et à qui écrire', () => {
    expect(home).toContain('En cas de doute, la source officielle fait foi.');
    expect(home).toContain("sans lien avec les services de l'État");
    expect(home).toContain(`mailto:${CREDITS.contact}`);
    expect(home).toContain(CREDITS.repository);
    expect(home).toContain(`Un jeu de ${CREDITS.author}.`);
  });

  it('mène aux autres pages, et affiche la mention d’accessibilité', () => {
    for (const url of ['./guide-du-testeur.html', './mentions-legales.html', './accessibilite.html']) expect(links(home)).toContain(url);
    expect(home).toContain(`>${CREDITS.pages.accessibility.label}</a>`);
    expect(home).toContain('./mentions-legales.html#donnees');
  });

  it('pendant la bêta, le dit et mène au guide du testeur ; à la sortie, cette partie est à retirer', () => {
    const beta = CURRENT_VERSION.includes('-');
    expect(home.includes('id="beta"')).toBe(beta);
    expect(home.includes('Version de test (bêta)')).toBe(beta);
  });
});

describe('pages hors du jeu', () => {
  it('sont construites avec le jeu', () => {
    const input = config.build?.rollupOptions?.input as Record<string, string>;
    expect(Object.values(input).sort()).toEqual(['accessibilite.html', 'guide-du-testeur.html', 'index.html', 'jouer/index.html', 'mentions-legales.html']);
  });

  it('sont en français, avec un titre, un lien d’évitement, le chemin de l’accueil et celui du jeu', () => {
    for (const html of [legal, accessibility, guide]) {
      expect(html).toContain('<html lang="fr">');
      expect(html).toMatch(/<title>[^<]+ — Val-d'Aléa<\/title>/);
      expect(html).toContain('href="#contenu"');
      expect(html).toContain('<main id="contenu"');
      expect(html).toContain('<a href="./jouer/">Revenir au jeu</a>');
      expect(html).toContain('<li><a href="./">Accueil</a></li>');
      // Aucun lien ne prend plus l'accueil pour le jeu.
      expect(html).not.toMatch(/<a href="\.\/">[^<]*(jeu|Jouer)/);
      // Chaque page mène à l'autre, et affiche la mention d'accessibilité.
      expect(html).toContain(`href="./mentions-legales.html"`);
      expect(html).toContain(`href="./guide-du-testeur.html"`);
      expect(html).toContain(`>${CREDITS.pages.accessibility.label}</a>`);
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
  });

  it('la déclaration d’accessibilité dit « non conforme », faute d’audit, et comment signaler une difficulté', () => {
    expect(accessibility).toContain('Val-d\'Aléa est non conforme avec le RGAA');
    expect(accessibility).toContain('aucun audit de conformité');
    expect(accessibility).toContain('Signaler une difficulté');
  });

  it('le guide du testeur dit quoi jouer, quoi essayer, quoi signaler et comment, et les problèmes connus', () => {
    for (const anchor of ['jouer', 'essayer', 'signaler', 'connus']) expect(guide, anchor).toContain(`<h2 id="${anchor}">`);
    // Les chapitres jouables, tels que le jeu les nomme.
    for (const title of ['La crue de la Follette', 'Le feu des Brandes', 'Le nuage des Vannes']) expect(guide).toContain(title);
    expect(guide).toContain('« Un problème est survenu »');
    expect(guide).toContain('./mentions-legales.html#donnees');
    expect(guide).toContain('<a href="./jouer/">ouvrez le jeu</a>');
  });
});
