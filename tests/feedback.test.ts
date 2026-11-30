import { describe, expect, it } from 'vitest';
import { ALL_ACTIONS, CHAPTERS } from '../src/content/chapitres';
import { CREDITS } from '../src/content/credits';
import { FEEDBACK_QUESTIONS, feedbackBody, feedbackSubject, feedbackSummary, mailtoLink, type FeedbackInput } from '../src/core/feedback';

const input: FeedbackInput = {
  versionName: 'bêta 1',
  version: '1.0.0-beta.1',
  chapter: 'La crue de la Follette',
  phase: 'préparation',
  done: ['mairie-accueil', 'mairie-dicrim', 'jeanne-refuge'],
  finished: [{ title: 'Le feu des Brandes', score: 72 }],
  badges: 4,
  device: 'tactile, 390 × 844 px',
  browser: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1',
};

describe('avis du joueur', () => {
  it('écrit à l’adresse du jeu', () => {
    expect(CREDITS.contact).toBe('contact@valdalea.fr');
  });

  it('nomme la version, et le chapitre depuis un bilan', () => {
    expect(feedbackSubject(input)).toBe("Val-d'Aléa, bêta 1 : mon avis");
    expect(feedbackSubject(input, 'Le feu des Brandes')).toBe("Val-d'Aléa, bêta 1 : mon avis sur « Le feu des Brandes »");
    expect(feedbackSubject({ versionName: null, version: '1.0.0' })).toBe("Val-d'Aléa, 1.0.0 : mon avis");
  });

  it('pose les trois questions, puis joint le résumé de la partie, que le joueur peut effacer', () => {
    const body = feedbackBody(input);
    for (const question of FEEDBACK_QUESTIONS) expect(body).toContain(question);
    expect(body.indexOf('Résumé de ma partie')).toBeGreaterThan(body.indexOf(FEEDBACK_QUESTIONS[2]));
    expect(body).toContain('- Version : bêta 1 (1.0.0-beta.1)');
    expect(body).toContain('- Chapitre : La crue de la Follette, préparation');
    expect(body).toContain('- Gestes accomplis : 3 (mairie-accueil, mairie-dicrim, jeanne-refuge)');
    expect(body).toContain('- Chapitres terminés : Le feu des Brandes (72 sur 100)');
  });

  it('dit « aucun » plutôt que de laisser une ligne vide', () => {
    const summary = feedbackSummary({ ...input, chapter: null, phase: 'prologue', done: [], finished: [] });
    expect(summary).toContain('Chapitre : prologue');
    expect(summary).toContain('Gestes accomplis : 0');
    expect(summary).toContain('Chapitres terminés : aucun');
  });

  it('encode le lien selon la RFC 6068 : espaces en %20, retours à la ligne en %0D%0A', () => {
    const link = mailtoLink(CREDITS.contact, feedbackSubject(input), feedbackBody(input));
    expect(link.startsWith('mailto:contact@valdalea.fr?subject=')).toBe(true);
    expect(link).toContain('%20');
    expect(link).toContain('%0D%0A');
    expect(link).not.toMatch(/[ \n+]/);
    const url = new URL(link);
    expect(url.searchParams.get('body')).toBe(feedbackBody(input).replaceAll('\r\n', '\n').replaceAll('\n', '\r\n'));
  });

  it('reste assez court pour toutes les messageries, même après tous les chapitres', () => {
    const everything: FeedbackInput = {
      ...input,
      done: ALL_ACTIONS.slice(0, 20).map((action) => action.id),
      finished: CHAPTERS.filter((chapter) => chapter.playable).map((chapter) => ({ title: chapter.title, score: 100 })),
    };
    // Au-delà d'environ 2 000 caractères, certaines messageries tronquent le lien.
    expect(mailtoLink(CREDITS.contact, feedbackSubject(everything, 'Le nuage des Vannes'), feedbackBody(everything)).length).toBeLessThan(2000);
  });
});
