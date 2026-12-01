import { describe, expect, it } from 'vitest';

/**
 * Le joueur est vouvoyé sans être genré : ni participe ni adjectif accordé au masculin quand il s'adresse à lui.
 * Le test lit les textes du jeu tels qu'ils sont écrits, contenus et interface.
 */
const sources = import.meta.glob<string>(['../src/content/*.ts', '../src/ui/**/*.ts'], { query: '?raw', import: 'default', eager: true });

/** Après un mot : ni lettre, ni chiffre (`\b` ignore les lettres accentuées). */
const END = '(?![\\p{L}\\p{N}])';

/** Les tournures qui ont déjà échappé à la relecture (#13) : « vous êtes monté », « pas tout à fait prêt », « Monsieur »… */
const GENDERED = [
  new RegExp(`[Vv]ous (?:vous )?(?:n'|n’)?(?:êtes|étiez|serez|seriez) (?:pas |en partie |tous )?(?:\\p{L}+és?|prêts?|partis?|mis|seuls?|celui)${END}`, 'u'),
  new RegExp(`[Vv]ous[^.]{0,30}(?:pas tout à fait|à moitié) prêt${END}`, 'u'),
  new RegExp(`[Vv]ous[^.]{0,40}(?:trempé|choqué|épuisé|inquiet)${END}`, 'u'),
  new RegExp(`[Vv]ous, son voisin${END}`, 'u'),
  /«\s*Monsieur/u,
];

describe('récit', () => {
  it('ne genre pas le joueur', () => {
    const found = Object.entries(sources).flatMap(([file, text]) =>
      text.split('\n').flatMap((line, index) => (GENDERED.some((pattern) => pattern.test(line)) ? [`${file}:${index + 1} ${line.trim().slice(0, 90)}`] : [])),
    );
    expect(found).toEqual([]);
  });
});
