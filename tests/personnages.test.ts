import { describe, expect, it } from 'vitest';
import { ALL_ACTIONS, ALL_QUESTIONS, ALL_SITUATIONS, CHAPTERS, playbookOf } from '../src/content/chapitres';
import { CHARACTER_IDS, CHARACTERS, charactersAt, portraitOf, type CharacterId } from '../src/content/personnages';
import { PLACE_TEXTS } from '../src/content/places';
import { findPlace } from '../src/world/model';
import { buildValDAlea } from '../src/world/valdalea';

const commune = buildValDAlea();

/** Ceux qu'on retrouve dans l'alerte, la crise ou le bilan : ils ont un second portrait, inquiet. */
const WORRIED: CharacterId[] = ['jeanne', 'lucien', 'nadia', 'ines', 'colette'];
/** Les personnages que nomme un texte, parmi ceux-là. */
const namedIn = (text: string, among: readonly CharacterId[]): CharacterId[] => among.filter((id) => text.includes(CHARACTERS[id].name));
const crises = CHAPTERS.filter((entry) => entry.playable).flatMap((entry) => playbookOf(entry.id).content?.crisis ?? []);

describe('personnages', () => {
  it('chaque personnage a son portrait, petit et léger', () => {
    // Les fichiers, lus par Vite sous forme d'adresse `data:` en base 64 : quatre caractères pour trois octets.
    const files = import.meta.glob<string>('../src/assets/portraits/*.webp', { query: '?inline', import: 'default', eager: true });
    const names = [...CHARACTER_IDS, ...WORRIED.map((id) => `${id}-inquiet`)];
    expect(Object.keys(files).sort()).toEqual(names.map((name) => `../src/assets/portraits/${name}.webp`).sort());
    // Quinze portraits ne doivent pas alourdir le jeu : quelques kilo-octets chacun.
    for (const name of names) expect((files[`../src/assets/portraits/${name}.webp`].length * 3) / 4, name).toBeLessThan(20_000);
    for (const id of CHARACTER_IDS) expect(CHARACTERS[id].portrait, id).toContain(id);
  });

  it('ceux qu’on retrouve dans l’alerte et la crise ont un second portrait, inquiet', () => {
    expect(CHARACTER_IDS.filter((id) => CHARACTERS[id].worried !== undefined)).toEqual(WORRIED);
    for (const id of WORRIED) {
      const character = CHARACTERS[id];
      expect(character.worried, id).toContain(`${id}-inquiet`);
      expect(portraitOf(character, 'inquiet'), id).toBe(character.worried);
      expect(portraitOf(character, 'inquiet'), id).not.toBe(character.portrait);
      expect(portraitOf(character, 'calme'), id).toBe(character.portrait);
    }
    // Les autres n'ont qu'un visage : on ne les croise que dans les moments calmes.
    expect(portraitOf(CHARACTERS.maire, 'inquiet')).toBe(CHARACTERS.maire.portrait);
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

  it('un geste de l’alerte fait avec un personnage montre son portrait inquiet', () => {
    const inAlert = ALL_ACTIONS.filter((action) => action.phase === 'vigilance' && action.speaker);
    expect(inAlert.length).toBeGreaterThan(0);
    for (const action of inAlert) expect(CHARACTERS[action.speaker!].worried, action.id).toBeDefined();
  });

  it('chaque décision de crise où parle un personnage montre son portrait inquiet', () => {
    // Au gymnase, Jeanne sert le café : la décision est celle du joueur, et ce n'est pas elle qui s'inquiète.
    const bystanders: Record<string, CharacterId[]> = { 'feu-telephone': ['jeanne'] };
    expect(ALL_SITUATIONS.filter((situation) => situation.speaker).length).toBeGreaterThan(0);
    for (const situation of ALL_SITUATIONS) {
      const named = namedIn(situation.context ?? '', WORRIED).filter((id) => !bystanders[situation.id]?.includes(id));
      if (named.length === 0) expect(situation.speaker, situation.id).toBeUndefined();
      else expect(named, situation.id).toContain(situation.speaker);
      if (situation.speaker) expect(CHARACTERS[situation.speaker].worried, situation.id).toBeDefined();
    }
  });

  it('une question posée chez un personnage, et qui le nomme, montre son portrait', () => {
    const asked = new Set<string>();
    for (const action of ALL_ACTIONS) {
      const here = charactersAt(action.place).map((character) => character.id);
      for (const id of action.questions ?? []) {
        const question = ALL_QUESTIONS.find((entry) => entry.id === id)!;
        const named = namedIn(question.context ?? '', here);
        if (named.length === 0) expect(question.speaker, id).toBeUndefined();
        else expect(named, id).toContain(question.speaker);
        // Pendant l'alerte, c'est le portrait inquiet qui se montre : il faut qu'il existe.
        if (question.speaker && action.phase === 'vigilance') expect(CHARACTERS[question.speaker].worried, id).toBeDefined();
        asked.add(id);
      }
    }
    // La clairière de Lucien, à débroussailler : son portrait de tous les jours.
    expect(ALL_QUESTIONS.find((question) => question.id === 'debroussailler')?.speaker).toBe('lucien');
    // Aucune question ne montre un personnage sans être posée par un geste, dans un lieu.
    for (const question of ALL_QUESTIONS) if (question.speaker) expect(asked, question.id).toContain(question.id);
  });

  it('dans le bilan, l’enjeu qui porte le nom d’un personnage montre son portrait', () => {
    const stakes = crises.flatMap((crisis) => crisis.stakes);
    expect(stakes.filter((stake) => stake.character).length).toBeGreaterThan(0);
    for (const stake of stakes) {
      const named = namedIn(stake.title, WORRIED);
      if (named.length === 0) expect(stake.character, stake.id).toBeUndefined();
      else expect(named, stake.id).toContain(stake.character);
      // Inquiet tant qu'il n'est pas tout à fait protégé : il lui faut les deux expressions.
      if (stake.character) expect(CHARACTERS[stake.character].worried, stake.id).toBeDefined();
    }
  });

  it('aucun portrait dans les récits de l’alerte ni dans le dénouement : ils racontent la commune entière', () => {
    for (const crisis of crises) {
      const cards = [...crisis.vigilance, ...crisis.onset].flatMap((beat) => ('tell' in beat ? [beat.tell] : []));
      for (const card of [...cards, crisis.ending]) expect(card.speaker, card.id).toBeUndefined();
    }
  });
});
