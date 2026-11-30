import { CREDITS } from '../content/credits';
import { h } from './dom';
import { handOff } from './leave';

/**
 * Donner son avis : l'adresse du jeu, rien de plus. Le joueur écrit depuis sa messagerie ; le jeu n'envoie rien.
 */

/** L'adresse du jeu, en lien : un clic ouvre la messagerie, sans que le jeu demande « Quitter le site ? ». */
export function contactLink(): HTMLAnchorElement {
  const link = h('a', { href: `mailto:${CREDITS.contact}` }, CREDITS.contact);
  link.addEventListener('click', handOff);
  return link;
}

/** L'encadré « Votre avis », à la fin d'un bilan. */
export function feedbackBox(about: string): HTMLElement {
  return h(
    'section',
    { class: 'feedback-box' },
    h('h3', null, 'Votre avis'),
    h('p', null, `Qu’avez-vous pensé de « ${about} » ? Ce qui vous a plu, gêné ou semblé faux : écrivez à `, contactLink(), '.'),
  );
}
