/**
 * Le rapport d'une erreur que rien n'a rattrapée : ce qui s'est passé, et dans quelles conditions. Le joueur le
 * voit, et peut le copier pour l'envoyer ; le jeu ne l'envoie nulle part. Rien de personnel : la version, où en
 * était la partie, l'écran, le navigateur, et l'erreur elle-même. Sans DOM.
 */

export interface ErrorDetails {
  /** « TypeError: x is undefined ». */
  message: string;
  /** La pile d'appels, telle que le navigateur la donne. */
  stack?: string;
  /** Fichier, ligne et colonne, quand le navigateur ne donne que cela. */
  where?: string;
}

export interface ErrorContext {
  version: string;
  at: Date;
  chapterId: string | null;
  phase: string;
  screen: string;
  browser: string;
  /** Erreurs survenues depuis l'ouverture du jeu, celle-ci comprise. */
  count: number;
}

/** Nombre de lignes de pile gardées : assez pour situer l'erreur, sans noyer le rapport. */
const STACK_LINES = 12;

/** Ce qu'une erreur a de lisible, quelle que soit sa forme : une `Error`, un texte, ou n'importe quelle valeur rejetée. */
export function describeError(reason: unknown, where?: string): ErrorDetails {
  if (reason instanceof Error) return { message: `${reason.name}: ${reason.message}`, stack: reason.stack, where };
  if (typeof reason === 'string') return { message: reason, where };
  let text: string;
  try {
    text = JSON.stringify(reason) ?? String(reason);
  } catch {
    text = String(reason);
  }
  return { message: text, where };
}

export function errorReport(error: ErrorDetails, context: ErrorContext): string {
  // Chrome répète le message en tête de la pile : on ne le garde qu'une fois.
  const stack = (error.stack ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && line !== error.message)
    .slice(0, STACK_LINES);
  const lines: Array<string | null> = [
    "Val-d'Aléa : rapport d'erreur",
    `Version : ${context.version}`,
    `Date : ${context.at.toISOString()}`,
    `Partie : ${context.chapterId ?? 'aucun chapitre'}, phase ${context.phase}`,
    `Écran : ${context.screen}`,
    `Navigateur : ${context.browser}`,
    context.count > 1 ? `Erreurs depuis l'ouverture du jeu : ${context.count}` : null,
    '',
    `Erreur : ${error.message}`,
    error.where ? `Endroit : ${error.where}` : null,
    ...(stack.length > 0 ? ['Pile :', ...stack.map((line) => `  ${line}`)] : []),
  ];
  return lines.filter((line): line is string => line !== null).join('\n');
}
