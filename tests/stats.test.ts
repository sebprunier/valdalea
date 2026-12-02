import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/content/chapitres';
import { CREDITS } from '../src/content/credits';
import { chapterEvent, cleanReferrer, countUrl, mayCount, PAGES, scoreEvent, type CountContext } from '../src/core/stats';

const published: CountContext = { production: true, hostname: 'www.valdalea.fr', enabled: true, doNotTrack: false, endpoint: 'https://valdalea.goatcounter.com/count' };

describe('mesure d’audience', () => {
  it('ne compte que le jeu publié, sur son domaine, si ni le joueur ni son navigateur ne le refusent', () => {
    expect(mayCount(published)).toBe(true);
    expect(mayCount({ ...published, production: false })).toBe(false);
    for (const hostname of ['localhost', '127.0.0.1', '[::1]', 'jeu.localhost', 'valdalea.test']) expect(mayCount({ ...published, hostname }), hostname).toBe(false);
    expect(mayCount({ ...published, enabled: false })).toBe(false);
    expect(mayCount({ ...published, doNotTrack: true })).toBe(false);
    expect(mayCount({ ...published, endpoint: null })).toBe(false);
  });

  it('compte à part la page d’accueil et le jeu', () => {
    expect(PAGES.home.path).toBe('/');
    expect(PAGES.game.path).toBe('/jouer');
    expect(PAGES.home.title).not.toBe(PAGES.game.title);
    const visit = new URL(countUrl(published.endpoint!, { ...PAGES.game, event: false }, '7'));
    expect(visit.searchParams.get('p')).toBe('/jouer');
    expect(visit.searchParams.has('e')).toBe(false);
  });

  it('appelle le compteur de GoatCounter avec ses paramètres documentés', () => {
    const visit = new URL(countUrl(published.endpoint!, { ...PAGES.home, event: false, screen: '390,844,3', referrer: 'https://exemple.fr/page' }, '42'));
    expect(visit.origin + visit.pathname).toBe('https://valdalea.goatcounter.com/count');
    expect(Object.fromEntries(visit.searchParams)).toEqual({ p: '/', t: "Val-d'Aléa : page d'accueil", s: '390,844,3', r: 'https://exemple.fr/page', rnd: '42' });
    const event = new URL(countUrl(published.endpoint!, { path: 'chapitre-ete-bilan', title: 'Le feu des Brandes : terminé', event: true }, '1'));
    expect(event.searchParams.get('e')).toBe('true');
    expect(event.searchParams.get('p')).toBe('chapitre-ete-bilan');
  });

  it('ne garde de la provenance que le site et la page, sans paramètres ni ancre', () => {
    expect(cleanReferrer('https://www.commune.fr/risques?utm_source=lettre&id=42#jeu')).toBe('https://www.commune.fr/risques');
    expect(cleanReferrer('')).toBeUndefined();
    expect(cleanReferrer('pas une adresse')).toBeUndefined();
  });

  it('ne prend pas une autre page du site pour une provenance', () => {
    const own = 'https://www.valdalea.fr';
    // De l'accueil au jeu, ou d'une page annexe à l'accueil : on ne « vient » pas de Val-d'Aléa.
    expect(cleanReferrer('https://www.valdalea.fr/', own)).toBeUndefined();
    expect(cleanReferrer('https://www.valdalea.fr/guide-du-testeur.html', own)).toBeUndefined();
    expect(cleanReferrer('https://www.commune.fr/risques?id=42', own)).toBe('https://www.commune.fr/risques');
    // Un autre site du même nom de domaine reste une provenance.
    expect(cleanReferrer('https://blog.valdalea.fr/billet', own)).toBe('https://blog.valdalea.fr/billet');
  });

  it('nomme les événements des chapitres sans « / » en tête, comme GoatCounter le demande', () => {
    for (const chapter of CHAPTERS.filter((entry) => entry.playable)) {
      for (const step of ['commence', 'vigilance', 'crise', 'bilan'] as const) {
        const name = chapterEvent(chapter.id, step);
        expect(name.startsWith('/'), name).toBe(false);
        expect(name).toBe(`chapitre-${chapter.id}-${step}`);
      }
    }
  });

  it('compte l’indice de préparation par tranche de 25, sans plus de précision', () => {
    expect(scoreEvent('automne', 0)).toBe('chapitre-automne-indice-0-24');
    expect(scoreEvent('automne', 24)).toBe('chapitre-automne-indice-0-24');
    expect(scoreEvent('automne', 25)).toBe('chapitre-automne-indice-25-49');
    expect(scoreEvent('automne', 74)).toBe('chapitre-automne-indice-50-74');
    expect(scoreEvent('automne', 75)).toBe('chapitre-automne-indice-75-100');
    expect(scoreEvent('automne', 100)).toBe('chapitre-automne-indice-75-100');
  });

  it('passe par GoatCounter, sur le site valdalea', () => {
    expect(CREDITS.stats.service).toBe('GoatCounter');
    expect(CREDITS.stats.endpoint).toBe('https://valdalea.goatcounter.com/count');
  });
});
