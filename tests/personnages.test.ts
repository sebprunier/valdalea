import { describe, expect, it } from 'vitest';
import { ALL_ACTIONS, CHAPTERS, playbookOf } from '../src/content/chapitres';
import { CHARACTER_IDS, CHARACTERS, charactersAt } from '../src/content/personnages';
import { PLACE_TEXTS } from '../src/content/places';
import { findPlace } from '../src/world/model';
import { buildValDAlea } from '../src/world/valdalea';

const commune = buildValDAlea();

describe('personnages', () => {
  it('chaque personnage a son portrait, petit et léger', () => {
    // Les fichiers, lus par Vite sous forme d'adresse `data:` en base 64 : quatre caractères pour trois octets.
    const files = import.meta.glob<string>('../src/assets/portraits/*.webp', { query: '?inline', import: 'default', eager: true });
    expect(Object.keys(files).sort()).toEqual(CHARACTER_IDS.map((id) => `../src/assets/portraits/${id}.webp`).sort());
    for (const id of CHARACTER_IDS) {
      const data = files[`../src/assets/portraits/${id}.webp`];
      // Dix portraits ne doivent pas alourdir le jeu : quelques kilo-octets chacun.
      expect((data.length * 3) / 4, id).toBeLessThan(20_000);
      expect(CHARACTERS[id].portrait, id).toContain(id);
    }
  });

  it('chaque personnage se rencontre dans un lieu de la commune, qui a sa fiche', () => {
    for (const id of CHARACTER_IDS) {
      const { places } = CHARACTERS[id];
      expect(places.length, id).toBeGreaterThan(0);
      for (const place of places) {
        expect(findPlace(commune, place), `${id} : ${place}`).toBeDefined();
        expect(PLACE_TEXTS[place], `${id} : ${place}`).toBeDefined();
      }
    }
  });

  it('la fiche de la maison d’Inès présente toute la famille, Inès en tête', () => {
    expect(charactersAt('ines').map((character) => character.id)).toEqual(['ines', 'colette', 'malo', 'karim']);
    expect(charactersAt('pont')).toEqual([]);
  });

  it('le maire accompagne la mission qui ouvre chaque chapitre', () => {
    for (const chapter of CHAPTERS.filter((entry) => entry.playable)) {
      expect(playbookOf(chapter.id).content?.opening.speaker, chapter.id).toBe('maire');
    }
  });

  it('un geste fait avec un personnage se passe chez lui', () => {
    const withSomeone = ALL_ACTIONS.filter((action) => action.speaker);
    expect(withSomeone.length).toBeGreaterThan(0);
    for (const action of withSomeone) expect(CHARACTERS[action.speaker!].places, action.id).toContain(action.place);
  });

  it('chaque geste qui nomme un personnage du lieu montre son portrait', () => {
    for (const action of ALL_ACTIONS) {
      const text = `${action.title} ${action.done}`.toLowerCase();
      const named = charactersAt(action.place).filter((character) => text.includes(character.name.toLowerCase()));
      if (named.length > 0) expect(action.speaker, action.id).toBeDefined();
    }
  });

  it('aucun portrait dans les moments de crise : ni les récits de l’alerte, ni le dénouement', () => {
    for (const chapter of CHAPTERS.filter((entry) => entry.playable)) {
      const crisis = playbookOf(chapter.id).content?.crisis;
      const cards = [...(crisis?.vigilance ?? []), ...(crisis?.onset ?? [])].flatMap((beat) => ('tell' in beat ? [beat.tell] : []));
      for (const card of [...cards, ...(crisis ? [crisis.ending] : [])]) expect(card.speaker, card.id).toBeUndefined();
    }
  });
});
