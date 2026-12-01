import { CREDITS } from '../content/credits';
import { h, icon, setText } from './dom';
import { handOff } from './leave';

/**
 * Donner son avis : l'adresse du jeu, rien de plus. Le joueur écrit depuis sa messagerie ; le jeu n'envoie rien.
 */

/**
 * L'adresse du jeu, en lien : un clic ouvre la messagerie, sans que le jeu demande « Quitter le site ? ». Sur un
 * ordinateur sans application de messagerie (Gmail dans le navigateur, par exemple), ce lien n'ouvre rien : une
 * icône, à côté, copie l'adresse.
 */
export function contactLink(): HTMLElement {
  const link = h('a', { href: `mailto:${CREDITS.contact}` }, CREDITS.contact);
  link.addEventListener('click', handOff);
  const copy = h('button', { type: 'button', class: 'copy-button', title: 'Copier l’adresse', 'aria-label': `Copier l’adresse ${CREDITS.contact}` }, icon('copier'));
  // Ce que la copie a donné, lu par les lecteurs d'écran ; à l'écran, l'icône devient une coche un instant.
  const status = h('span', { class: 'sr-only', role: 'status' });
  let restore = 0;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(CREDITS.contact);
      setText(status, 'Adresse copiée.');
      copy.replaceChildren(icon('coche'));
      copy.dataset.copied = 'true';
      window.clearTimeout(restore);
      restore = window.setTimeout(() => {
        copy.replaceChildren(icon('copier'));
        delete copy.dataset.copied;
        status.textContent = '';
      }, 2000);
    } catch {
      setText(status, 'La copie n’a pas fonctionné : sélectionnez l’adresse pour la copier.');
    }
  });
  return h('span', { class: 'contact' }, link, copy, status);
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
