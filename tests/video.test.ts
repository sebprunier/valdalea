import { describe, expect, it } from 'vitest';
import { ETE } from '../src/content/feu';
import { HIVER } from '../src/content/industriel';
import { AUTOMNE } from '../src/content/inondation';
import { distance } from '../src/core/geometry';
import { PLAYER_RADIUS, WALK_SPEED } from '../src/game/constants';
import { SKIES } from '../src/render/weather';
import { accueil } from '../src/video/accueil';
import { skyAt, veilOf, walk, type Cut, type FilmWorld, type SoundScript } from '../src/video/model';
import { RESEAUX_CAPTIONS, reseaux } from '../src/video/reseaux';
import { ambienceAt, listeningAt, soundscapeOf, wavFile } from '../src/video/soundtrack';
import { between, hold, key, linear, numbers, shown, spans, steps } from '../src/video/timeline';
import { buildElevation } from '../src/world/elevation';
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

  it('fait apparaître puis disparaître en fondu', () => {
    expect(shown(0.9, 1, 3)).toBe(0);
    expect(shown(2, 1, 3)).toBe(1);
    expect(shown(2.9, 1, 3)).toBeGreaterThan(0);
    expect(shown(3, 1, 3)).toBe(0);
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

describe('présentation pour les réseaux', () => {
  const cut = reseaux(world) as Cut & { sound: SoundScript };
  const times = Array.from({ length: Math.round(cut.duration * cut.fps) }, (_, i) => i / cut.fps);
  const frames = times.map((t) => ({ t, frame: cut.frame(t) }));
  const crises = [AUTOMNE, ETE, HIVER].map((content) => content.crisis!);

  it('dure moins d’une minute, en 16:9, avec du son', () => {
    expect(cut.duration).toBeLessThanOrEqual(60);
    expect([cut.width, cut.height]).toEqual([1920, 1080]);
    expect(cut.loop).toBe(false);
    expect(cut.sound).toBeDefined();
  });

  it('montre une décision de chaque crise, mot pour mot, la bonne réponse jamais en premier', () => {
    const shownCards = new Map(frames.flatMap(({ frame }) => (frame.card ? [[frame.card.situation.id, frame.card] as const] : [])));
    expect(shownCards.size).toBe(3);
    for (const card of shownCards.values()) {
      const crisis = crises.find((entry) => entry.situations.includes(card.situation));
      expect(crisis, card.situation.id).toBeDefined();
      const index = crisis!.situations.indexOf(card.situation);
      expect(card.title).toBe(`${crisis!.name} — décision ${index + 1} sur ${crisis!.situations.length}`);
      expect([...card.order].sort()).toEqual(card.situation.choices.map((choice) => choice.id).sort());
      expect(card.situation.choices.find((choice) => choice.id === card.order[0])?.correct).toBe(false);
    }
  });

  it('tranche la crue et le nuage comme il faut, et le feu de travers : le jeu dit alors ce qui arrive', () => {
    const answers = Object.fromEntries(frames.flatMap(({ frame }) => (frame.card ? [[frame.card.situation.id, frame.card.situation.choices.find((choice) => choice.id === frame.card?.answer)] as const] : [])));
    expect(answers.voiture?.correct).toBe(true);
    expect(answers['nuage-ecole']?.correct).toBe(true);
    expect(answers['feu-emporter']).toMatchObject({ id: 'trier', correct: false });
    // Ce qu'il arrive quand on fait le tour des pièces : la fenêtre le raconte.
    expect(answers['feu-emporter']?.outcome).toBeTruthy();
  });

  it('laisse le temps de lire : la question, puis ce qu’il faut retenir, plus longtemps après un mauvais choix', () => {
    for (const id of ['voiture', 'feu-emporter', 'nuage-ecole']) {
      const open = frames.filter(({ frame }) => frame.card?.situation.id === id && frame.card.opacity === 1);
      const asking = open.filter(({ frame }) => !frame.card?.answered).length / cut.fps;
      const lesson = open.filter(({ frame }) => frame.card?.reveal === 1).length / cut.fps;
      const wrong = !open[0].frame.card?.situation.choices.find((choice) => choice.id === open[0].frame.card?.answer)?.correct;
      expect(asking, id).toBeGreaterThanOrEqual(3);
      expect(lesson, id).toBeGreaterThanOrEqual(wrong ? 5 : 3);
    }
  });

  it('une seule chose à lire à la fois : ni phrase ni barre du jeu pendant une décision', () => {
    for (const { t, frame } of frames) {
      if (frame.card) expect(frame.caption, `${t} s`).toBeNull();
      if (frame.card && frame.card.opacity > 0.5) expect(frame.hud?.opacity ?? 0, `${t} s`).toBeLessThan(0.5);
    }
    // Les phrases tiennent sur deux lignes, et restent assez longtemps pour être lues.
    for (const caption of RESEAUX_CAPTIONS.filter((entry) => entry.kind === 'phrase')) {
      expect(caption.lines.length).toBeLessThanOrEqual(2);
      expect(caption.to - caption.from, caption.lines.join(' ')).toBeGreaterThanOrEqual(2.4);
    }
    // Elle finit sur où jouer.
    expect(cut.frame(cut.duration).caption?.lines).toContain('valdalea.fr');
  });

  it('fait entendre le jeu quand c’est cohérent : la pluie et la rivière sur la crue, le feu, puis la sirène', () => {
    const scape = soundscapeOf(commune, buildElevation(commune));
    const during = (t: number) => listeningAt(cut.frame(t), scape);
    const flood = frames.find(({ frame }) => frame.card?.situation.id === 'voiture')!.t;
    const fire = frames.find(({ frame }) => frame.card?.situation.id === 'feu-emporter')!.t;
    expect(during(flood).sky.rain).toBeGreaterThan(0.5);
    expect(during(flood).flood).toBeGreaterThan(1);
    expect(during(fire).fire).toBeGreaterThan(0.5);
    expect(ambienceAt(cut, flood + 1, scape).rumble).toBeGreaterThan(0);
    expect(ambienceAt(cut, fire + 1, scape).roar).toBeGreaterThan(0);
    // La sirène, quand le nuage s'échappe de l'usine ; les oiseaux, seulement par temps sec.
    const siren = cut.sound.cues.find((cue) => cue.cue === 'sirene')!;
    expect(cut.frame(siren.at + 1).plume.level).toBeGreaterThan(0);
    for (const bird of cut.sound.birds) expect(cut.frame(bird.at).sky, `oiseau à ${bird.at} s`).toMatchObject({ from: 'sec', to: 'sec' });
    // Au début et à la fin, seule la nappe, qui arrive et s'en va sans à-coup.
    for (const t of [0, cut.duration]) {
      expect(Math.max(...Object.values(ambienceAt(cut, t, scape)))).toBe(0);
      expect(cut.sound.bed(t)).toBe(0);
    }
    for (const { at } of [...cut.sound.cues, ...cut.sound.birds]) expect(at).toBeLessThan(cut.duration);
  });
});

describe('fichier de la bande-son', () => {
  it('est un WAV en PCM 16 bits, voies entrelacées', () => {
    const bytes = wavFile([new Float32Array([0, 1, -1]), new Float32Array([0.5, -0.5, 2])], 48000);
    const view = new DataView(bytes.buffer);
    const text = (offset: number, length: number) => String.fromCharCode(...bytes.subarray(offset, offset + length));
    expect(text(0, 4)).toBe('RIFF');
    expect(text(8, 8)).toBe('WAVEfmt ');
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(text(36, 4)).toBe('data');
    expect(view.getUint32(40, true)).toBe(12);
    expect([0, 1, 2, 3, 4, 5].map((i) => view.getInt16(44 + i * 2, true))).toEqual([0, 16383, 32767, -16384, -32768, 32767]);
  });
});
