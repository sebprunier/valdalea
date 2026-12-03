import type { Vec } from '../core/geometry';

/**
 * Le temps d'un film : des valeurs qui passent d'une clé à la suivante, sur une courbe douce. Un montage (voir
 * `accueil`) n'est fait que de cela : à chaque instant, il dit où regarde la caméra, quel temps il fait, où en sont la
 * crue, le feu et le nuage. Le même instant donne toujours la même image. Sans DOM.
 */

/** Une courbe, de 0 à 1 : comment une valeur passe d'une clé à la suivante. */
export type Ease = (u: number) => number;

export const linear: Ease = (u) => u;
/** Démarre et s'arrête en douceur. */
export const inOut: Ease = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);
/** Démarre vite, s'arrête en douceur. */
export const out: Ease = (u) => 1 - (1 - u) ** 3;
/** Démarre en douceur, finit vite. */
export const inward: Ease = (u) => u ** 3;
/** Garde la valeur de la clé précédente jusqu'à la suivante : un changement d'un coup. */
export const hold: Ease = () => 0;

/** Une clé : la valeur atteinte à cet instant (en secondes), et la courbe qui y mène depuis la clé précédente. */
export interface Key<T> {
  at: number;
  value: T;
  ease?: Ease;
}

export const key = <T>(at: number, value: T, ease?: Ease): Key<T> => ({ at, value, ease });

export const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

/**
 * Une valeur qui suit ses clés : avant la première, elle vaut la première ; après la dernière, la dernière.
 * @param mix le mélange de deux valeurs, de 0 (la première) à 1 (la seconde)
 */
export function track<T>(keys: ReadonlyArray<Key<T>>, mix: (a: T, b: T, u: number) => T): (t: number) => T {
  if (keys.length === 0) throw new Error('Une piste sans clé');
  for (let i = 1; i < keys.length; i++) {
    if (keys[i].at < keys[i - 1].at) throw new Error(`Clés dans le désordre : ${keys[i - 1].at} s, puis ${keys[i].at} s`);
  }
  return (t) => {
    if (t <= keys[0].at) return keys[0].value;
    for (let i = 1; i < keys.length; i++) {
      const to = keys[i];
      if (t >= to.at) continue;
      const from = keys[i - 1];
      const u = (t - from.at) / (to.at - from.at);
      return mix(from.value, to.value, (to.ease ?? inOut)(u));
    }
    return keys[keys.length - 1].value;
  };
}

/** Une piste de nombres. */
export const numbers = (keys: ReadonlyArray<Key<number>>): ((t: number) => number) => track(keys, lerp);

/** Une piste de points : le chemin va droit d'une clé à l'autre. */
export const points = (keys: ReadonlyArray<Key<Vec>>): ((t: number) => Vec) => track(keys, (a, b, u) => ({ x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) }));

/**
 * Une piste d'étendues (ce que la caméra embrasse) : elle varie en proportion, pas en quantité. Passer de 4 000 à
 * 1 000 mètres prend autant de temps que de 1 000 à 250 : le zoom semble régulier.
 */
export const spans = (keys: ReadonlyArray<Key<number>>): ((t: number) => number) => track(keys, (a, b, u) => a * (b / a) ** u);

/** Une piste de valeurs qui changent d'un coup : chacune vaut à partir de son instant. */
export function steps<T>(keys: ReadonlyArray<Key<T>>): (t: number) => T {
  return track(
    keys.map((k) => ({ ...k, ease: hold })),
    (a) => a,
  );
}

/** Où en est-on entre deux instants : 0 avant le premier, 1 après le second, et entre les deux, sur la courbe. */
export function between(t: number, from: number, to: number, ease: Ease = inOut): number {
  if (t <= from) return 0;
  if (t >= to) return 1;
  return ease((t - from) / (to - from));
}

/** Ce qui apparaît à un instant et disparaît à un autre, en fondu : son opacité, de 0 à 1. */
export function shown(t: number, from: number, to: number, fade = 0.4): number {
  return between(t, from, from + fade) * (1 - between(t, to - fade, to));
}
