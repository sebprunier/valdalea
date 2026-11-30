import { describe, expect, it } from 'vitest';
import { describeError, errorReport, type ErrorContext } from '../src/core/errorReport';
import { Store } from '../src/core/store';

const context: ErrorContext = {
  version: '1.0.0-beta.1',
  at: new Date('2026-12-01T10:30:00Z'),
  chapterId: 'automne',
  phase: 'preparation',
  screen: 'tactile, 390 × 844 px',
  browser: 'Mozilla/5.0 (iPhone)',
  count: 1,
};

describe('rapport d’erreur', () => {
  it('lit toute forme d’erreur : une Error, un texte, une valeur rejetée', () => {
    expect(describeError(new TypeError('x is undefined')).message).toBe('TypeError: x is undefined');
    expect(describeError('Script error.').message).toBe('Script error.');
    expect(describeError({ code: 42 }).message).toBe('{"code":42}');
    expect(describeError(undefined).message).toBe('undefined');
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    expect(describeError(circular).message).toBe('[object Object]');
  });

  it('dit la version, où en était la partie, l’écran, le navigateur et l’erreur', () => {
    const error = new TypeError('x is undefined');
    error.stack = 'TypeError: x is undefined\n    at paint (painter.ts:12:3)\n    at frame (game.ts:40:5)';
    const report = errorReport(describeError(error), context);
    expect(report).toContain('Version : 1.0.0-beta.1');
    expect(report).toContain('Date : 2026-12-01T10:30:00.000Z');
    expect(report).toContain('Partie : automne, phase preparation');
    expect(report).toContain('Écran : tactile, 390 × 844 px');
    expect(report).toContain('Erreur : TypeError: x is undefined');
    expect(report).toContain('  at paint (painter.ts:12:3)');
    // Le message n'est pas répété en tête de la pile.
    expect(report.match(/x is undefined/g)).toHaveLength(1);
  });

  it('garde une pile courte, et compte les erreurs qui se répètent', () => {
    const error = new Error('boucle');
    error.stack = ['Error: boucle', ...Array.from({ length: 40 }, (_, index) => `    at f${index} (a.ts:${index}:1)`)].join('\n');
    const report = errorReport(describeError(error), { ...context, count: 57, chapterId: null, phase: 'accueil' });
    expect(report.split('\n').filter((line) => line.startsWith('  at '))).toHaveLength(12);
    expect(report).toContain("Erreurs depuis l'ouverture du jeu : 57");
    expect(report).toContain('Partie : aucun chapitre, phase accueil');
  });

  it('donne l’endroit quand le navigateur n’a que cela', () => {
    expect(errorReport(describeError('Script error.', 'index.js:1:2048'), context)).toContain('Endroit : index.js:1:2048');
  });
});

describe('une erreur au milieu d’un changement', () => {
  it('laisse la partie telle qu’elle était : un changement d’état est entier ou n’est pas', () => {
    const store = new Store({ done: ['a'], minutes: 10 });
    const before = store.get();
    expect(() =>
      store.update(() => {
        throw new Error('panne au milieu du geste');
      }),
    ).toThrow();
    expect(store.get()).toBe(before);
  });
});
