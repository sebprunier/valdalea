import { CURRENT_VERSION } from '../content/nouveautes';
import { gameFileName, writeGameFile } from '../core/saveFile';
import type { GameState } from '../core/state';
import { h } from './dom';
import { handOff } from './leave';

/**
 * La partie dans un fichier, côté navigateur : la remettre au joueur par un téléchargement, et lui faire choisir
 * le fichier d'une partie à reprendre. Ce que le fichier contient, et comment il est relu : `core/saveFile`.
 */

/** Ce qu'a donné la reprise d'une partie depuis un fichier. `problem` : pourquoi rien n'a été repris ; `null` quand le joueur y a renoncé. */
export type LoadOutcome = { done: true } | { done: false; problem: string | null };

/** Une partie pèse quelques kilo-octets : au-delà de cette taille, le fichier n'en est pas une, et n'est pas lu. */
const MAX_SIZE = 1_000_000;

/** L'adresse du dernier fichier remis au navigateur : elle est rendue quand le suivant la remplace. */
let lastUrl: string | null = null;

/** Enregistre la partie dans un fichier : le navigateur le télécharge. Renvoie le nom du fichier. */
export function downloadGame(state: GameState): string {
  const at = new Date();
  const name = gameFileName(at);
  // Certains navigateurs demandent d'abord au joueur s'il veut ce fichier : l'adresse doit vivre jusqu'à sa réponse.
  // Elle n'est donc pas rendue après un délai, mais au téléchargement suivant : quelques kilo-octets, une seule fois.
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  const url = URL.createObjectURL(new Blob([writeGameFile(state, { version: CURRENT_VERSION, at })], { type: 'application/json' }));
  lastUrl = url;
  const link = h('a', { href: url, download: name, hidden: true });
  // Un téléchargement n'est pas un départ : le navigateur n'a pas à demander « Quitter le site ? ».
  handOff();
  // Dans le document, mais hors des fenêtres : certains navigateurs ignorent le clic d'un lien qui n'y est pas.
  document.body.append(link);
  link.click();
  link.remove();
  return name;
}

/** Le texte d'un fichier choisi par le joueur. `null` : trop gros pour être une partie, ou illisible. */
export async function readFileText(file: File): Promise<string | null> {
  if (file.size > MAX_SIZE) return null;
  try {
    return await file.text();
  } catch {
    return null;
  }
}

/**
 * Un bouton qui fait choisir un fichier au joueur. Le sélecteur du navigateur est ouvert par un vrai bouton, au
 * clavier comme au doigt ; le champ de fichier lui-même reste caché.
 *
 * @returns le bouton et son champ, à placer ensemble dans la fenêtre d'où ils servent
 */
export function filePicker(label: string, className: string, onPicked: (file: File) => void): [HTMLButtonElement, HTMLInputElement] {
  // Les fichiers `.json`, et tout ce que l'appareil range comme tel ; le contenu est vérifié à la lecture.
  const input = h('input', { type: 'file', accept: '.json,application/json', hidden: true, tabindex: '-1', 'aria-hidden': 'true' });
  const button = h('button', { type: 'button', class: className }, label);
  button.addEventListener('click', () => input.click());
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    // Le champ est vidé : choisir deux fois de suite le même fichier doit le relire.
    input.value = '';
    if (file) onPicked(file);
  });
  return [button, input];
}
