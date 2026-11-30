/**
 * L'avis d'un joueur : un courriel prérempli, qu'il écrit et envoie lui-même depuis sa messagerie.
 *
 * Rien ne part sans lui : le jeu prépare un message (trois questions, puis un résumé de la partie), le
 * joueur le relit, le modifie ou l'efface, et l'envoie. Aucun service tiers, aucune donnée enregistrée.
 * Sans DOM : ce qui décrit l'appareil est donné par l'interface.
 */

export interface FeedbackInput {
  /** « bêta 1 », tel que le journal des nouveautés nomme la version. */
  versionName: string | null;
  /** « 1.0.0-beta.1 ». */
  version: string;
  /** Le chapitre en cours, ou le dernier joué ; `null` avant d'en avoir choisi un. */
  chapter: string | null;
  /** Où en est la partie : « prologue », « préparation »… */
  phase: string;
  /** Identifiants des gestes accomplis dans la partie en cours. */
  done: readonly string[];
  /** Chapitres menés au bout, avec leur meilleur indice de préparation. */
  finished: ReadonlyArray<{ title: string; score: number }>;
  badges: number;
  /** Écran et navigateur, tels que l'interface les décrit. */
  device: string;
  browser: string;
}

/** Les questions posées, dans l'ordre : le joueur répond sous chacune. */
export const FEEDBACK_QUESTIONS = ['Ce qui m’a plu :', 'Ce qui m’a gêné, bloqué ou semblé faux :', 'Une idée pour améliorer le jeu :'] as const;

/** Le résumé joint au message, ligne par ligne : ce que le joueur voit avant de l'envoyer. */
export function feedbackSummary(input: FeedbackInput): string[] {
  const finished = input.finished.map((entry) => `${entry.title} (${entry.score} sur 100)`).join(', ');
  return [
    `Version : ${input.versionName ? `${input.versionName} (${input.version})` : input.version}`,
    `Chapitre : ${input.chapter ? `${input.chapter}, ${input.phase}` : input.phase}`,
    `Gestes accomplis : ${input.done.length}${input.done.length > 0 ? ` (${input.done.join(', ')})` : ''}`,
    `Chapitres terminés : ${finished || 'aucun'}`,
    `Badges : ${input.badges}`,
    `Écran : ${input.device}`,
    `Navigateur : ${input.browser}`,
  ];
}

/** L'objet du message. Depuis un bilan, il nomme le chapitre. */
export function feedbackSubject(input: Pick<FeedbackInput, 'versionName' | 'version'>, about?: string): string {
  const version = input.versionName ?? input.version;
  return `Val-d'Aléa, ${version} : mon avis${about ? ` sur « ${about} »` : ''}`;
}

/** Le corps du message : les questions, avec la place d'y répondre, puis le résumé, que le joueur peut effacer. */
export function feedbackBody(input: FeedbackInput): string {
  return [
    'Bonjour,',
    '',
    ...FEEDBACK_QUESTIONS.flatMap((question) => [question, '', '']),
    '---',
    'Résumé de ma partie (vous pouvez l’effacer) :',
    ...feedbackSummary(input).map((line) => `- ${line}`),
  ].join('\r\n');
}

/** Le lien qui ouvre la messagerie du joueur, message prêt. Espaces et retours à la ligne encodés selon la RFC 6068. */
export function mailtoLink(address: string, subject: string, body: string): string {
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
