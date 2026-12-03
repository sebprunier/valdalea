import { CHAPTERS } from '../content/chapitres';
import { ETE } from '../content/feu';
import { HIVER } from '../content/industriel';
import { AUTOMNE } from '../content/inondation';
import type { ChapterContent, SkyId } from '../content/model';
import type { Vec } from '../core/geometry';
import { findPlace, findSector } from '../world/model';
import { walk, type Cut, type FilmFrame, type FilmWorld, type HudShot } from './model';
import { between, inOut, key, linear, numbers, out, points, spans, steps, type Key } from './timeline';

/**
 * La boucle de la page d'accueil : vingt secondes, sans le son, qui tournent en boucle à côté de la présentation du
 * jeu. Elles montrent la commune, puis ses trois risques tels que le jeu les montre : la crue de la Follette dans le
 * Bas-Bourg, le feu des Brandes qui descend de la forêt vers le hameau, le nuage toxique qui part de l'usine des
 * Vannes. Rien n'y est dit qui ne soit écrit dans la page.
 *
 * Déroulé :
 * 1. La commune vue de haut, par beau temps ; la caméra plonge vers le Bas-Bourg, où le personnage marche le long du quai.
 * 2. La pluie arrive, la vigilance passe à l'orange puis au rouge, la Follette déborde dans les rues.
 * 3. La caméra file au nord-est : la canicule, puis la fumée ; le feu descend de la forêt, le hameau part.
 * 4. Elle descend vers l'usine : un jour d'hiver, le nuage s'étire vers la Cité des Vannes.
 * 5. Elle remonte : la commune vue de haut, le calme revenu. La boucle reprend.
 */

/** Les débuts de chaque moment, en secondes. */
const T = {
  dive: 0.8,
  flood: 3.4,
  toFire: 8.2,
  fire: 9.8,
  toCloud: 13.4,
  cloud: 14.8,
  back: 17.9,
  end: 20,
} as const;

/** La commune entière : la première et la dernière image. */
const OVERVIEW = { x: 2250, y: 1500, span: 4500 };

/** Ce qu'affiche la barre du jeu pendant la crise d'un chapitre, avec le temps qu'il y fait. */
function hudOf(content: ChapterContent, chapterId: string, sector: string, phase: 'vigilance' | 'crise'): Omit<HudShot, 'opacity'> {
  const situation = content.situation[phase];
  return {
    sector,
    chapter: CHAPTERS.find((chapter) => chapter.id === chapterId)?.title ?? chapterId,
    sky: situation.sky,
    vigilance: { level: situation.level, text: situation.indicator },
  };
}

export function accueil(world: FilmWorld): Cut {
  const { commune } = world;
  const at = (placeId: string): Vec => {
    const place = findPlace(commune, placeId);
    if (!place) throw new Error(`Lieu inconnu : ${placeId}`);
    return place.pos;
  };
  const sectorName = (id: string): string => findSector(commune, id)?.name ?? id;

  // ---------------------------------------------------------------- Caméra
  const center = points([
    key(0, OVERVIEW),
    key(T.dive, OVERVIEW),
    key(T.flood, { x: 2120, y: 2090 }),
    key(T.toFire, { x: 2170, y: 2050 }, linear),
    key(T.fire, { x: 3900, y: 900 }),
    key(T.toCloud, { x: 3880, y: 930 }, linear),
    key(T.cloud, { x: 3750, y: 1880 }),
    key(T.back, { x: 3730, y: 1885 }, linear),
    key(T.end, OVERVIEW),
  ]);
  const span = spans([
    key(0, OVERVIEW.span),
    key(T.dive, 4300, linear),
    key(T.flood, 1000),
    key(T.toFire, 1450, linear),
    // Entre deux lieux, la caméra prend de la hauteur.
    key((T.toFire + T.fire) / 2, 2600, out),
    key(T.fire, 1300),
    key(T.toCloud, 1250, linear),
    key((T.toCloud + T.cloud) / 2, 1800, out),
    key(T.cloud, 1200),
    key(T.back, 1140, linear),
    key(T.end, OVERVIEW.span),
  ]);

  // ------------------------------------------------------------------ Ciel
  const skyKeys: Array<Key<SkyId>> = [
    key(0, 'sec'),
    key(T.flood + 1.2, 'sec'),
    key(T.flood + 2.0, 'pluie'),
    key(T.flood + 3.0, 'forte-pluie'),
    key(T.toFire + 0.2, 'forte-pluie'),
    key(T.fire - 0.2, 'canicule'),
    key(T.fire + 1.8, 'canicule'),
    key(T.fire + 3.0, 'fumee'),
    key(T.toCloud + 0.2, 'fumee'),
    key(T.cloud - 0.2, 'froid'),
    key(T.back + 0.6, 'froid'),
    key(T.end - 0.4, 'sec'),
  ];
  // Le ciel passe de clé en clé : entre deux clés, il est entre deux ciels.
  function skyAtTime(t: number): FilmFrame['sky'] {
    for (let i = 1; i < skyKeys.length; i++) {
      const to = skyKeys[i];
      if (t >= to.at) continue;
      const from = skyKeys[i - 1];
      return { from: from.value, to: to.value, mix: between(t, from.at, to.at) };
    }
    const last = skyKeys[skyKeys.length - 1].value;
    return { from: last, to: last, mix: 0 };
  }

  // -------------------------------------------------------------- Dangers
  const floodLevel = numbers([key(T.flood + 1.4, 0), key(T.toFire, 1.6, inOut)]);
  const floodOpacity = numbers([key(T.toFire + 0.2, 1), key(T.fire - 0.4, 0)]);
  const fireLevel = numbers([key(T.toFire + 0.6, 0), key(T.fire, 0.3, linear), key(T.toCloud + 0.3, 0.92, linear)]);
  const fireOpacity = numbers([key(T.toCloud + 0.5, 1), key(T.cloud, 0)]);
  const plumeLevel = numbers([key(T.cloud - 0.2, 0), key(T.back + 0.2, 1, out)]);
  const plumeOpacity = numbers([key(T.back + 0.6, 1), key(T.end - 0.4, 0)]);

  // ------------------------------------------------- Personnage et repères
  // Il marche le long du quai, de l'école jusque chez lui ; l'été, il quitte la maison de Lucien pour le hameau ;
  // l'hiver, il est chez Inès, et y reste : on se met à l'abri.
  const toHome = walk(world, at('ecole'), at('domicile'), T.dive + 1.6);
  const toHamlet = walk(world, at('lucien'), at('brandes'), T.fire + 1.6);
  const atInes = walk(world, at('ines'), at('ines'), 0);
  const actors = numbers([
    key(T.flood - 0.9, 0),
    key(T.flood - 0.1, 1),
    key(T.toFire + 0.1, 1),
    key(T.toFire + 0.4, 0),
    key(T.fire - 0.3, 0),
    key(T.fire + 0.1, 1),
    key(T.toCloud + 0.1, 1),
    key(T.toCloud + 0.4, 0),
    key(T.cloud - 0.3, 0),
    key(T.cloud + 0.1, 1),
    key(T.back + 0.2, 1),
    key(T.back + 0.6, 0),
  ]);
  const walker = (t: number): FilmFrame['player'] => (t < T.toFire + 0.5 ? toHome.at(t) : t < T.toCloud + 0.5 ? toHamlet.at(t) : atInes.at(t));

  // ------------------------------------------------------- Barre du jeu
  // Comme dans le jeu : le temps qu'il fait et la vigilance changent avec le récit.
  const flood = hudOf(AUTOMNE, 'automne', sectorName('bas-bourg'), 'crise');
  const fire = hudOf(ETE, 'ete', sectorName('brandes'), 'vigilance');
  const cloud = hudOf(HIVER, 'hiver', sectorName('cite'), 'crise');
  const hudBase = steps([key(0, flood), key(T.toFire + 0.5, fire), key(T.toCloud + 0.5, cloud)]);
  const hudSky = steps<SkyId>([
    key(0, AUTOMNE.situation.preparation.sky),
    key(T.flood + 1.6, 'pluie'),
    key(T.flood + 2.5, 'forte-pluie'),
    key(T.toFire + 0.5, ETE.situation.vigilance.sky),
    key(T.fire + 2.4, ETE.situation.crise.sky),
    key(T.toCloud + 0.5, HIVER.situation.crise.sky),
  ]);
  const hudVigilance = steps([
    key(0, { level: AUTOMNE.situation.preparation.level, text: AUTOMNE.situation.preparation.indicator }),
    key(T.flood + 1.2, { level: AUTOMNE.situation.vigilance.level, text: AUTOMNE.situation.vigilance.indicator }),
    key(T.flood + 2.5, flood.vigilance),
    key(T.toFire + 0.5, fire.vigilance),
    key(T.toCloud + 0.5, cloud.vigilance),
  ]);
  const hudOpacity = numbers([
    key(T.flood - 0.6, 0),
    key(T.flood, 1),
    key(T.toFire, 1),
    key(T.toFire + 0.4, 0),
    key(T.fire - 0.2, 0),
    key(T.fire + 0.2, 1),
    key(T.toCloud, 1),
    key(T.toCloud + 0.4, 0),
    key(T.cloud - 0.2, 0),
    key(T.cloud + 0.2, 1),
    key(T.back, 1),
    key(T.back + 0.4, 0),
  ]);

  return {
    id: 'accueil',
    title: "Boucle de la page d'accueil",
    width: 1280,
    height: 800,
    fps: 30,
    duration: T.end,
    unit: 1.6,
    // La première image : la vidéo démarre sans saut.
    poster: 0,
    loop: true,
    frame(t) {
      const c = center(t);
      const opacity = hudOpacity(t);
      return {
        view: { x: c.x, y: c.y, span: span(t) },
        sky: skyAtTime(t),
        flood: { level: floodLevel(t), opacity: floodOpacity(t) },
        fire: { level: fireLevel(t), opacity: fireOpacity(t) },
        plume: { level: plumeLevel(t), opacity: plumeOpacity(t) },
        player: walker(t),
        actors: actors(t),
        hud: opacity > 0 ? { ...hudBase(t), sky: hudSky(t), vigilance: hudVigilance(t), opacity } : null,
        caption: null,
        card: null,
      };
    },
  };
}
