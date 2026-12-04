import pkg from '../../package.json' with { type: 'json' };

/**
 * Qui a fait le jeu, sous quelles licences, et où le trouver. Affiché dans le
 * téléphone, Paramètres puis « À propos ».
 */
export const CREDITS = {
  name: "Val-d'Aléa",
  version: pkg.version,
  author: 'Sébastien Prunier',
  /** Le site de l'auteur : son nom y mène, partout où il est cité. */
  authorUrl: 'https://sebprunier.com',
  site: 'https://www.valdalea.fr',
  repository: 'https://github.com/sebprunier/valdalea',
  issues: 'https://github.com/sebprunier/valdalea/issues',
  /** L'adresse du jeu : avis des joueurs, contact. */
  contact: 'contact@valdalea.fr',
  /** La mesure d'audience, anonyme (voir core/stats) : le service, et son adresse de comptage. */
  stats: { service: 'GoatCounter', endpoint: 'https://valdalea.goatcounter.com/count' as string | null },
  /**
   * Les pages du site, à côté du jeu : chacune dans son dossier, à la racine du site (`path`), sans extension dans
   * son adresse. Le jeu est dans le sien (`/jouer/`) : de lui, elles sont un dossier plus haut (`url`).
   */
  pages: {
    /** La page d'accueil du site : ce qu'est le jeu, à qui il s'adresse, d'où viennent ses consignes. */
    home: { label: 'Présentation du jeu', path: '', url: '../' },
    /** Pendant une préversion : ce qu'il y a à jouer, quoi essayer, quoi signaler, les problèmes connus (tenus à la main). */
    guide: { label: 'Guide du testeur', path: 'guide-du-testeur/', url: '../guide-du-testeur/' },
    /** Pour celles et ceux qui informent sur les risques : jouer à plusieurs, en discuter, les ressources, et le contact. */
    groups: { label: 'Pour les communes et les enseignants', path: 'communes-et-enseignants/', url: '../communes-et-enseignants/' },
    /** De quoi parler du jeu sans avoir à demander : textes, images, vidéo, blason (fichiers dans public/presse/). */
    press: { label: 'Kit presse', path: 'presse/', url: '../presse/' },
    legal: { label: 'Mentions légales et données personnelles', path: 'mentions-legales/', url: '../mentions-legales/' },
    /** La mention que le RGAA demande d'afficher : « non conforme » tant qu'aucun audit n'a été fait (#3). */
    accessibility: { label: 'Accessibilité : non conforme', path: 'accessibilite/', url: '../accessibilite/' },
  },
  /** Le dossier du jeu, depuis la racine du site. */
  gamePath: 'jouer/',
  /** D'où viennent les portraits des personnages. */
  portraits: 'Les portraits des personnages ont été générés par intelligence artificielle, avec ChatGPT (OpenAI), d’après une planche de référence commune.',
  licences: {
    code: { name: 'MIT', url: 'https://github.com/sebprunier/valdalea/blob/main/LICENSE' },
    contents: { name: 'Creative Commons Attribution - Partage dans les mêmes conditions 4.0 (CC BY-SA 4.0)', url: 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr' },
  },
} as const;
