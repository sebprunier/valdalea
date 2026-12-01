import { CHARACTERS, portraitOf, type Character, type CharacterId, type Mood } from '../content/personnages';
import { h } from './dom';

/**
 * Portraits des personnages. Le nom est toujours écrit à côté : le portrait est
 * un décor, que les lecteurs d'écran ignorent (`alt` vide). Son expression aussi :
 * l'inquiétude d'un personnage est dans le texte qu'il accompagne.
 */

/** Diamètre d'affichage, en pixels CSS. Les images font 192 px de côté : nettes jusqu'à 96 px sur un écran haute densité. */
const SIZES = { petit: 40, moyen: 64 } as const;

export function portrait(character: Character, size: keyof typeof SIZES = 'moyen', mood: Mood = 'calme'): HTMLImageElement {
  const side = String(SIZES[size]);
  return h('img', { class: `portrait portrait--${size}`, src: portraitOf(character, mood), alt: '', width: side, height: side, decoding: 'async' });
}

/** Les personnes qu'on rencontre dans un lieu : portrait, nom, et qui elles sont. */
export function peopleList(characters: readonly Character[]): HTMLElement | null {
  if (characters.length === 0) return null;
  return h(
    'ul',
    { class: 'people', 'aria-label': characters.length > 1 ? 'Les personnes que vous rencontrez ici' : 'La personne que vous rencontrez ici' },
    ...characters.map((character) =>
      h('li', { class: 'people__item' }, portrait(character), h('span', { class: 'people__text' }, h('strong', null, character.name), h('span', { class: 'people__role' }, character.role))),
    ),
  );
}

/**
 * Ce qui se passe avec un personnage (le résultat d'un geste, la mise en situation d'une question ou d'une décision
 * de crise) : son portrait et son nom, à côté du texte.
 */
export function saidBy(id: CharacterId | undefined, text: HTMLElement, mood: Mood = 'calme'): HTMLElement {
  if (!id) return text;
  const character = CHARACTERS[id];
  return h('div', { class: 'said' }, portrait(character, 'moyen', mood), h('div', { class: 'said__text' }, h('p', { class: 'said__name' }, character.name), text));
}

/** Le sort d'un personnage, dans le bilan : son portrait à côté du récit. Son nom est dans le titre de l'enjeu, juste au-dessus. */
export function fateOf(id: CharacterId | undefined, text: HTMLElement, mood: Mood): HTMLElement {
  if (!id) return text;
  return h('div', { class: 'said' }, portrait(CHARACTERS[id], 'moyen', mood), h('div', { class: 'said__text' }, text));
}

/**
 * En-tête d'un moment raconté : le portrait de celui dont on rapporte les paroles,
 * à côté de l'heure du récit.
 */
export function speakerHeader(id: CharacterId | undefined, kicker: HTMLElement): HTMLElement {
  if (!id) return kicker;
  const character = CHARACTERS[id];
  return h('div', { class: 'speaker' }, portrait(character, 'petit'), h('div', { class: 'speaker__text' }, kicker, h('p', { class: 'speaker__name' }, character.name)));
}
