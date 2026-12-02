import { CURRENT_VERSION } from '../content/nouveautes';
import { describeError, errorReport, type ErrorDetails } from '../core/errorReport';
import { contactLink } from './avis';
import { createDialog } from './dialog';
import { h, isTouchScreen, setText } from './dom';
import { allowLeave } from './leave';

/**
 * Les erreurs que rien n'a rattrapées, une fois le jeu démarré (avant, c'est le script de `jouer/index.html` qui
 * prévient le joueur). Le joueur est prévenu dans une fenêtre du jeu, sa partie est enregistrée sur-le-champ, et
 * un rapport dit ce qui s'est passé : il peut le copier et l'envoyer. Rien ne part tout seul.
 *
 * La fenêtre ne s'ouvre qu'une fois par ouverture du jeu : une erreur qui se répète à chaque image ne doit pas
 * en ouvrir une à chaque image. Les suivantes sont seulement comptées dans le rapport.
 */

export interface CrashDeps {
  /** Où en est la partie, pour le rapport. */
  where(): { chapterId: string | null; phase: string };
  /** Enregistre la partie tout de suite, telle qu'elle est. */
  save(): void;
  /** La première erreur depuis l'ouverture du jeu : la mesure d'audience la compte, sans rien de son contenu. */
  counted?(): void;
  /** Enregistre la partie dans un fichier, à joindre au signalement ; renvoie le nom du fichier. */
  saveFile(): string;
}

export interface CrashWatch {
  /** Signale une erreur à la main (en développement : `valdalea.panne()`). */
  report(reason: unknown, where?: string): void;
}

export function watchErrors(deps: CrashDeps): CrashWatch {
  let count = 0;
  let shown = false;
  // Une erreur pendant le traitement d'une erreur ne relance pas le traitement : pas de boucle.
  let handling = false;

  function report(reason: unknown, where?: string): void {
    count += 1;
    if (handling) return;
    handling = true;
    try {
      // La sauvegarde est faite d'un bloc, à partir d'un état toujours entier : l'enregistrer maintenant, c'est
      // permettre de recharger sans rien perdre. Si c'est elle qui échoue, tant pis : on prévient quand même.
      try {
        deps.save();
      } catch {
        // rien
      }
      if (!shown) {
        shown = true;
        deps.counted?.();
        show(describeError(reason, where));
      }
    } catch (failure) {
      // La fenêtre elle-même n'a pas pu s'ouvrir : au moins la console le dit.
      console.error('Erreur du jeu, et la fenêtre qui devait la signaler n’a pas pu s’ouvrir :', reason, failure);
    } finally {
      handling = false;
    }
  }

  function show(error: ErrorDetails): void {
    const text = errorReport(error, {
      version: CURRENT_VERSION,
      at: new Date(),
      ...deps.where(),
      screen: `${isTouchScreen() ? 'tactile' : 'souris ou pavé tactile'}, ${window.innerWidth} × ${window.innerHeight} px`,
      browser: navigator.userAgent,
      count,
    });
    const dialog = createDialog({ id: 'erreur', title: 'Un problème est survenu' });

    const reload = h('button', { type: 'button', class: 'button button--primary' }, 'Recharger le jeu');
    reload.addEventListener('click', () => {
      allowLeave();
      window.location.reload();
    });
    const keep = h('button', { type: 'button', class: 'button' }, 'Continuer quand même');
    keep.addEventListener('click', () => dialog.close());

    const copy = h('button', { type: 'button', class: 'button' }, 'Copier le rapport');
    const status = h('p', { class: 'fine-print', role: 'status' });
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(text);
        setText(status, 'Rapport copié : collez-le dans votre courriel.');
      } catch {
        setText(status, 'La copie n’a pas fonctionné : sélectionnez le texte du rapport, puis copiez-le.');
      }
    });

    // La partie elle-même aide à retrouver l'erreur : le joueur peut la joindre à son message.
    const saveFile = h('button', { type: 'button', class: 'button' }, 'Enregistrer ma partie dans un fichier');
    const fileStatus = h('p', { class: 'fine-print', role: 'status' });
    saveFile.addEventListener('click', () => {
      try {
        setText(fileStatus, `Votre partie est dans le fichier «\u00a0${deps.saveFile()}\u00a0», avec vos téléchargements : joignez-le à votre courriel.`);
      } catch {
        setText(fileStatus, 'Le fichier n’a pas pu être écrit. Le rapport suffit.');
      }
    });

    dialog.body.append(
      h('p', { class: 'lead' }, 'Le jeu a rencontré une erreur. Votre partie est enregistrée : en rechargeant le jeu, vous la reprendrez là où vous en étiez.'),
      h('div', { class: 'dialog__actions dialog__actions--start' }, reload, keep),
      h('h3', null, 'Nous aider à corriger'),
      h('p', null, 'Copiez le rapport ci-dessous et envoyez-le à ', contactLink(), ', en disant, si vous le pouvez, ce que vous faisiez. Il ne contient rien de personnel : la version du jeu, où en était votre partie, votre écran, votre navigateur, et l’erreur.'),
      copy,
      status,
      h('details', null, h('summary', null, 'Voir le rapport'), h('pre', { class: 'error-report' }, text)),
      h('p', null, 'Vous pouvez aussi joindre votre partie : le fichier ne contient que son état (les lieux visités, les gestes accomplis, vos badges, vos réglages).'),
      saveFile,
      fileStatus,
    );
    dialog.open(null);
  }

  // Les erreurs de script (pas celles d'une image qui ne charge pas : elles ne remontent pas jusqu'à la fenêtre).
  window.addEventListener('error', (event) => {
    report(event.error ?? event.message, event.filename ? `${event.filename}:${event.lineno}:${event.colno}` : undefined);
  });
  window.addEventListener('unhandledrejection', (event) => report(event.reason));
  // Le jeu prend la relève du script de démarrage de `jouer/index.html` : c'est désormais lui qui prévient.
  document.documentElement.dataset.erreurs = 'jeu';

  return { report };
}
