import { describe, expect, it } from 'vitest';
import { ETE } from '../src/content/feu';
import { HIVER } from '../src/content/industriel';
import { AUTOMNE } from '../src/content/inondation';
import { distance } from '../src/core/geometry';
import { PLAYER_RADIUS, WALK_SPEED } from '../src/game/constants';
import { SKIES } from '../src/render/weather';
import { accueil } from '../src/video/accueil';
import { skyAt, veilOf, walk, type FilmWorld } from '../src/video/model';
import { between, hold, key, linear, numbers, spans, steps } from '../src/video/timeline';
import { FIRE_SPENT } from '../src/world/fire';
import { buildRoadMask, buildWalkGrid } from '../src/world/grid';
import { findPlace } from '../src/world/model';
import { Pathfinder } from '../src/world/pathfinding';
import { PLUME_GONE } from '../src/world/plume';
import { buildValDAlea } from '../src/world/valdalea';
import config from '../vite.config';

const commune = buildValDAlea();
const world: FilmWorld = { commune, pathfinder: new Pathfinder(buildWalkGrid(commune), PLAYER_RADIUS + 0.5, buildRoadMask(commune)) };
const place = (id: string) => findPlace(commune, id)!.pos;

describe('ligne de temps', () => {
  it('une piste vaut sa première clé avant, sa dernière après, et suit sa courbe entre deux', () => {
    const value = numbers([key(1, 10), key(3, 20, linear), key(4, 0, hold)]);
    expect(value(0)).toBe(10);
    expect(value(2)).toBe(15);
    expect(value(3)).toBe(20);
    expect(value(3.9)).toBe(20);
    expect(value(4)).toBe(0);
    expect(value(9)).toBe(0);
  });

  it('par défaut, une valeur part et arrive en douceur', () => {
    const value = numbers([key(0, 0), key(1, 1)]);
    expect(value(0.5)).toBeCloseTo(0.5);
    expect(value(0.1)).toBeLessThan(0.1);
    expect(value(0.9)).toBeGreaterThan(0.9);
  });

  it('le zoom varie en proportion : à mi-chemin de 4 000 à 1 000 mètres, la caméra en montre 2 000', () => {
    expect(spans([key(0, 4000), key(1, 1000, linear)])(0.5)).toBeCloseTo(2000);
  });

  it('une valeur en marches vaut à partir de son instant', () => {
    const value = steps([key(0, 'a'), key(2, 'b')]);
    expect(value(1.99)).toBe('a');
    expect(value(2)).toBe('b');
  });

  it('refuse des clés dans le désordre', () => {
    expect(() => numbers([key(2, 0), key(1, 1)])).toThrow();
  });

  it('dit où l’on en est entre deux instants', () => {
    expect(between(0, 1, 2)).toBe(0);
    expect(between(1.5, 1, 2, linear)).toBe(0.5);
    expect(between(3, 1, 2)).toBe(1);
  });
});

describe('ciel du film', () => {
  it('reprend le voile et la pluie des ciels du jeu', () => {
    for (const sky of Object.keys(SKIES) as Array<keyof typeof SKIES>) {
      const [r, g, b, a] = veilOf(sky);
      const at = skyAt(sky, sky, 0);
      expect(at.veil, sky).toBe(`rgb(${r} ${g} ${b} / ${Math.round(a * 1000) / 10}%)`);
      expect(at.rain, sky).toBe(SKIES[sky].rain);
    }
  });

  it('un ciel sans voile se fond dans l’autre sans changer sa couleur', () => {
    const [r, g, b] = veilOf('forte-pluie');
    const half = skyAt('sec', 'forte-pluie', 0.5);
    expect(half.veil.startsWith(`rgb(${r} ${g} ${b} / `)).toBe(true);
    expect(half.rain).toBeCloseTo(SKIES['forte-pluie'].rain / 2);
  });
});

describe('personnage du film', () => {
  it('suit un itinéraire du jeu, à la vitesse de la marche, et se tourne vers la caméra à l’arrivée', () => {
    const from = place('ecole');
    const to = place('domicile');
    const walker = walk(world, from, to, 2);
    expect(walker.arrival).toBeGreaterThan(2 + distance(from, to) / WALK_SPEED - 0.01);
    expect(walker.at(0)).toMatchObject({ x: from.x, y: from.y, moving: false });
    expect(walker.at(2.5).moving).toBe(true);
    const end = walker.at(walker.arrival + 1);
    expect(distance(end, to)).toBeLessThan(15);
    expect(end).toMatchObject({ moving: false, facing: Math.PI / 2 });
  });
});

describe('boucle de la page d’accueil', () => {
  const cut = accueil(world);
  const times = Array.from({ length: Math.round(cut.duration * cut.fps) + 1 }, (_, i) => i / cut.fps);

  it('dure de 15 à 20 secondes, en paysage, et sa dernière image rejoint la première', () => {
    expect(cut.duration).toBeGreaterThanOrEqual(15);
    expect(cut.duration).toBeLessThanOrEqual(20);
    expect(cut.width).toBeGreaterThan(cut.height);
    expect(cut.loop).toBe(true);
    const first = cut.frame(0);
    const last = cut.frame(cut.duration);
    expect(last.view).toEqual(first.view);
    expect(skyAt(last.sky.from, last.sky.to, last.sky.mix)).toEqual(skyAt(first.sky.from, first.sky.to, first.sky.mix));
    for (const frame of [first, last]) {
      expect(frame.actors).toBe(0);
      expect(frame.hud).toBeNull();
      for (const hazard of [frame.flood, frame.fire, frame.plume]) expect(hazard.level === 0 || hazard.opacity === 0).toBe(true);
    }
  });

  it('montre les dangers aux niveaux mêmes du jeu', () => {
    const highest = Math.max(...(AUTOMNE.crisis?.situations ?? []).map((situation) => situation.hazard));
    for (const t of times) {
      const frame = cut.frame(t);
      expect(frame.flood.level).toBeLessThanOrEqual(highest);
      expect(frame.fire.level).toBeLessThanOrEqual(FIRE_SPENT);
      expect(frame.plume.level).toBeLessThanOrEqual(PLUME_GONE);
      // La caméra reste au-dessus de la commune.
      expect(frame.view.x).toBeGreaterThanOrEqual(0);
      expect(frame.view.x).toBeLessThanOrEqual(commune.width);
      expect(frame.view.y).toBeGreaterThanOrEqual(0);
      expect(frame.view.y).toBeLessThanOrEqual(commune.height);
    }
    // Chacun des trois dangers est montré, à un moment, en entier.
    expect(times.some((t) => cut.frame(t).flood.level === highest && cut.frame(t).flood.opacity === 1)).toBe(true);
    expect(times.some((t) => cut.frame(t).fire.level > 0.8 && cut.frame(t).fire.opacity === 1)).toBe(true);
    expect(times.some((t) => cut.frame(t).plume.level >= 0.95 && cut.frame(t).plume.opacity === 1)).toBe(true);
  });

  it('la barre du haut dit ce que dit le jeu pendant chaque crise', () => {
    const shown = new Set(times.map((t) => cut.frame(t).hud?.vigilance.text).filter(Boolean));
    for (const content of [AUTOMNE, ETE, HIVER]) expect(shown, content.situation.crise.indicator).toContain(content.situation.crise.indicator);
    const chapters = new Set(times.map((t) => cut.frame(t).hud?.chapter).filter(Boolean));
    expect([...chapters]).toEqual(['La crue de la Follette', 'Le feu des Brandes', 'Le nuage des Vannes']);
  });

  it('n’est pas publiée avec le site : seule la vidéo l’est', () => {
    const input = Object.values(config.build?.rollupOptions?.input as Record<string, string>);
    expect(input).not.toContain('bande-annonce/index.html');
  });
});
