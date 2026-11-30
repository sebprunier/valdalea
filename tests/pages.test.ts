import { describe, expect, it } from 'vitest';
import { CREDITS } from '../src/content/credits';
import config from '../vite.config';

// Les pages qui se lisent sans lancer de partie, telles qu'elles sont publiées.
const pages = import.meta.glob<string>(['../mentions-legales.html', '../accessibilite.html'], { query: '?raw', import: 'default', eager: true });
const legal = pages['../mentions-legales.html'];
const accessibility = pages['../accessibilite.html'];

describe('pages hors du jeu', () => {
  it('sont construites avec le jeu, et le jeu y mène', () => {
    const input = config.build?.rollupOptions?.input as Record<string, string>;
    expect(Object.values(input).sort()).toEqual(['accessibilite.html', 'index.html', 'mentions-legales.html']);
    expect(CREDITS.pages.legal.url).toBe('./mentions-legales.html');
    expect(CREDITS.pages.accessibility.url).toBe('./accessibilite.html');
  });

  it('sont en français, avec un titre, un lien d’évitement et le chemin du retour au jeu', () => {
    for (const html of [legal, accessibility]) {
      expect(html).toContain('<html lang="fr">');
      expect(html).toMatch(/<title>[^<]+ — Val-d'Aléa<\/title>/);
      expect(html).toContain('href="#contenu"');
      expect(html).toContain('<main id="contenu"');
      expect(html).toContain('<a href="./">Revenir au jeu</a>');
      // Chaque page mène à l'autre, et affiche la mention d'accessibilité.
      expect(html).toContain(`href="./mentions-legales.html"`);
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
});
