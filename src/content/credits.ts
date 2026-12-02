import pkg from '../../package.json';

/**
 * Qui a fait le jeu, sous quelles licences, et où le trouver. Affiché dans le
 * téléphone, Paramètres puis « À propos ».
 */
export const CREDITS = {
  name: "Val-d'Aléa",
  version: pkg.version,
  author: 'Sébastien Prunier',
  site: 'https://www.valdalea.fr',
  repository: 'https://github.com/sebprunier/valdalea',
  issues: 'https://github.com/sebprunier/valdalea/issues',
  /** L'adresse du jeu : avis des joueurs, contact. */
  contact: 'contact@valdalea.fr',
  /** La mesure d'audience, anonyme (voir core/stats) : le service, et son adresse de comptage. */
  stats: { service: 'GoatCounter', endpoint: 'https://valdalea.goatcounter.com/count' as string | null },
  /**
   * Les pages qui se lisent sans lancer de partie. Leurs adresses partent de celle du jeu (`/jouer/`) : elles sont
   * à la racine du site, un dossier plus haut.
   */
  pages: {
    /** La page d'accueil du site : ce qu'est le jeu, à qui il s'adresse, d'où viennent ses consignes. */
    home: { label: 'Présentation du jeu', url: '../' },
    /** Pendant la bêta : ce qu'il y a à jouer, quoi essayer, quoi signaler, les problèmes connus (tenus à la main). */
    guide: { label: 'Guide du testeur', url: '../guide-du-testeur.html' },
    legal: { label: 'Mentions légales et données personnelles', url: '../mentions-legales.html' },
    /** La mention que le RGAA demande d'afficher : « non conforme » tant qu'aucun audit n'a été fait (#3). */
    accessibility: { label: 'Accessibilité : non conforme', url: '../accessibilite.html' },
  },
  /** D'où viennent les portraits des personnages. */
  portraits: 'Les portraits des personnages ont été générés par intelligence artificielle, avec ChatGPT (OpenAI), d’après une planche de référence commune.',
  licences: {
    code: { name: 'MIT', url: 'https://github.com/sebprunier/valdalea/blob/main/LICENSE' },
    contents: { name: 'Creative Commons Attribution - Partage dans les mêmes conditions 4.0 (CC BY-SA 4.0)', url: 'https://creativecommons.org/licenses/by-sa/4.0/deed.fr' },
  },
} as const;
