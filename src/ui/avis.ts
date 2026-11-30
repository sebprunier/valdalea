import { CREDITS } from '../content/credits';
import { feedbackBody, feedbackSubject, mailtoLink, type FeedbackInput } from '../core/feedback';
import { h, icon, isTouchScreen } from './dom';

/**
 * Donner son avis : un bouton ouvre la messagerie du joueur, message prêt ; pour qui écrit depuis une
 * messagerie en ligne, que ce bouton n'ouvre pas, le message se copie, et l'adresse est écrite en toutes lettres.
 */

/** L'écran et le navigateur du joueur, pour le résumé joint à son avis. */
export function deviceInfo(): Pick<FeedbackInput, 'device' | 'browser'> {
  return {
    device: `${isTouchScreen() ? 'tactile' : 'souris ou pavé tactile'}, ${window.innerWidth} × ${window.innerHeight} px`,
    browser: navigator.userAgent,
  };
}

/** Écrire son avis, ou le copier. `about` : le chapitre dont on parle, depuis son bilan. */
export function feedbackActions(input: FeedbackInput, about?: string): HTMLElement {
  const subject = feedbackSubject(input, about);
  const body = feedbackBody(input);
  const write = h(
    'a',
    { class: 'button button--primary', href: mailtoLink(CREDITS.contact, subject, body) },
    icon('avis'),
    'Écrire mon avis',
    h('span', { class: 'sr-only' }, ' (ouvre votre messagerie)'),
  );
  const copy = h('button', { type: 'button', class: 'button' }, 'Copier le message');
  const status = h('p', { class: 'fine-print', role: 'status' });
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(`${subject}\n\n${body.replaceAll('\r\n', '\n')}`);
      status.textContent = `Message copié : collez-le dans un courriel à ${CREDITS.contact}.`;
    } catch {
      status.textContent = `La copie n'a pas fonctionné : écrivez directement à ${CREDITS.contact}.`;
    }
  });
  return h(
    'div',
    { class: 'stack' },
    h('div', { class: 'feedback__actions' }, write, copy),
    status,
    h('p', { class: 'fine-print' }, 'Si votre messagerie ne s’ouvre pas, copiez le message et envoyez-le à ', h('a', { href: `mailto:${CREDITS.contact}` }, CREDITS.contact), '.'),
  );
}

/** L'encadré « Votre avis », à la fin d'un bilan. */
export function feedbackBox(input: FeedbackInput, about: string): HTMLElement {
  return h(
    'section',
    { class: 'feedback-box' },
    h('h3', null, 'Votre avis'),
    h('p', null, `Qu’avez-vous pensé de « ${about} » ? Ce qui vous a plu, gêné ou semblé faux : dites-le à l’auteur du jeu, en quelques mots. Vous relisez le message avant de l’envoyer.`),
    feedbackActions(input, about),
  );
}
