import { describe, expect, it } from 'vitest';
import { GUIDE_STEPS, guideDid, guideRank, guideStep, newGuide, readGuide, type GuideFacts, type GuideProgress } from '../src/core/guide';

const prologue: GuideFacts = { prologueDone: false, underway: false };
const choosing: GuideFacts = { prologueDone: true, underway: false };
const inChapter: GuideFacts = { prologueDone: true, underway: true };

/** Fait une suite de gestes. */
const after = (...steps: Array<(typeof GUIDE_STEPS)[number]>): GuideProgress => steps.reduce<GuideProgress>((progress, step) => guideDid(progress, step), newGuide());

describe('découverte guidée', () => {
  it('enchaîne ses étapes au fil du prologue, chacune validée par son geste', () => {
    expect(guideStep(newGuide(), prologue)).toBe('deplacer');
    expect(guideStep(after('deplacer'), prologue)).toBe('ouvrir');
    // Un premier lieu ouvert, qui n'est pas toujours la mairie : le carnet de mission dit où aller.
    expect(guideStep(after('deplacer', 'ouvrir'), prologue)).toBe('mission');
    // Le maire rencontré, le DICRIM lu : le téléphone, pour choisir son premier chapitre.
    expect(guideStep(after('deplacer', 'ouvrir', 'mission'), choosing)).toBe('telephone');
    expect(after('deplacer', 'ouvrir', 'mission', 'telephone')).toBeNull();
  });

  it("n'a rien à montrer tant que la suite n'a pas de sens : le téléphone avant la fin du prologue", () => {
    expect(guideStep(after('deplacer', 'ouvrir', 'mission'), prologue)).toBeNull();
    // Rien à montrer pour l'instant n'est pas « terminée » : la suite viendra.
    expect(after('deplacer', 'ouvrir', 'mission')).not.toBeNull();
  });

  it('le prologue fini sans avoir ouvert le carnet : le téléphone d’abord, pour choisir un chapitre, puis le carnet', () => {
    expect(guideStep(after('deplacer', 'ouvrir'), choosing)).toBe('telephone');
    expect(guideStep(after('deplacer', 'ouvrir', 'telephone'), choosing)).toBeNull();
    expect(guideStep(after('deplacer', 'ouvrir', 'telephone'), inChapter)).toBe('mission');
    expect(after('deplacer', 'ouvrir', 'telephone', 'mission')).toBeNull();
  });

  it('ne montre pas ce que le joueur a déjà fait de lui-même', () => {
    // Il a ouvert le téléphone et le carnet pendant le prologue, par curiosité.
    const curious = after('telephone', 'mission');
    expect(guideStep(curious, prologue)).toBe('deplacer');
    expect(after('telephone', 'mission', 'deplacer', 'ouvrir')).toBeNull();
    // Ouvrir un lieu ne dispense pas de l'étape « se déplacer », qui vient avant.
    expect(guideStep(after('ouvrir'), prologue)).toBe('deplacer');
    expect(guideStep(after('ouvrir', 'deplacer'), choosing)).toBe('telephone');
  });

  it('garde les étapes faites dans leur ordre, sans doublon', () => {
    expect(after('telephone', 'deplacer', 'telephone')).toEqual(['deplacer', 'telephone']);
    expect(after('telephone', 'mission')).toEqual(['mission', 'telephone']);
    const progress = after('deplacer');
    expect(guideDid(progress, 'deplacer')).toBe(progress);
  });

  it('reste terminée une fois passée ou finie', () => {
    expect(guideStep(null, inChapter)).toBeNull();
    expect(guideDid(null, 'deplacer')).toBeNull();
  });

  it('numérote ses étapes à partir de 1', () => {
    expect(GUIDE_STEPS.map(guideRank)).toEqual([1, 2, 3, 4]);
  });

  it("relit la progression d'une sauvegarde sans s'y fier", () => {
    // Une partie d'avant la découverte : elle ne la voit pas d'office.
    expect(readGuide(undefined)).toBeNull();
    expect(readGuide(null)).toBeNull();
    expect(readGuide('deplacer')).toBeNull();
    expect(readGuide([])).toEqual([]);
    expect(readGuide(['ouvrir', 'inconnue', 'deplacer', 'deplacer', 3])).toEqual(['deplacer', 'ouvrir']);
    expect(readGuide([...GUIDE_STEPS])).toBeNull();
  });
});
