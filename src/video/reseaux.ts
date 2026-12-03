import { CHAPTERS } from '../content/chapitres';
import { ETE } from '../content/feu';
import { HIVER } from '../content/industriel';
import { AUTOMNE } from '../content/inondation';
import type { ChapterContent, SkyId, Situation } from '../content/model';
import type { Vec } from '../core/geometry';
import { findPlace, findSector } from '../world/model';
import { walk, type CaptionShot, type CardShot, type Chord, type Cut, type FilmFrame, type FilmWorld, type HudShot, type SoundScript } from './model';
import { between, inOut, key, linear, numbers, out, points, shown, spans, steps, type Key } from './timeline';

/**
 * La vidéo de présentation pour les réseaux (LinkedIn d'abord) : 53 secondes, en 16:9, avec du texte pour se
 * comprendre sans le son, et une bande-son. Elle dit ce qu'est le jeu, puis montre ses trois risques, chacun avec
 * une décision de crise telle que le jeu la pose, la réponse et ce qu'il faut retenir.
 *
 * Déroulé :
 * 1. Le titre, sur la commune vue de haut.
 * 2. « Une commune inventée, des consignes réelles. » La caméra plonge vers le Bas-Bourg, par beau temps.
 * 3. « Vous préparez votre foyer, vos voisins et la commune… puis vous décidez quoi faire quand le danger arrive. »
 *    La pluie arrive, l'alerte sonne, la Follette déborde. Décision : la voiture restée sur le quai.
 * 4. « L'été venu, le feu arrive par le massif, et le hameau doit partir. » Décision : ce qu'emporte Lucien. Celle-ci
 *    est mal tranchée, pour montrer ce que le jeu en dit : ce qui arrive, et ce qu'il fallait répondre.
 * 5. « Un jeudi, la sirène retentit : cette fois, on ne part pas, on se met à l'abri. » Décision : Inès veut aller
 *    chercher son fils à l'école.
 * 6. La commune vue de haut, le calme revenu, et la carte de fin : où jouer.
 *
 * Les phrases reprennent celles de la page d'accueil et des chapitres ; les décisions sont celles du jeu, mot pour mot.
 */

/** Les débuts de chaque moment, en secondes. */
const T = {
  title: 0,
  dive: 2.6,
  prepare: 6.4,
  rain: 8.9,
  flood: 11.8,
  toFire: 20,
  fire: 21.6,
  fireCard: 24.6,
  toCloud: 34.8,
  cloud: 36.4,
  cloudCard: 39.6,
  back: 47.8,
  end: 53,
} as const;

/**
 * Durée d'une décision à l'écran, et l'instant où le choix est fait, depuis son ouverture : le temps de voir la
 * situation et les choix, puis, plus longuement, de lire ce qu'il faut retenir. Un mauvais choix en dit davantage :
 * ce qui arrive, et ce qu'il fallait répondre ; il reste plus longtemps.
 */
const CARD = { length: 8.4, wrong: 10.4, pick: 3.6 } as const;

/** La commune entière. */
const OVERVIEW = { x: 2250, y: 1500, span: 4500 };

/** Une phrase, de son apparition à sa disparition. */
interface Caption {
  from: number;
  to: number;
  kind: CaptionShot['kind'];
  lines: readonly string[];
}

const CAPTIONS: readonly Caption[] = [
  { from: T.title + 0.3, to: T.dive + 0.9, kind: 'titre', lines: ["Val-d'Aléa", 'Un jeu pour se préparer aux risques majeurs'] },
  { from: T.dive + 1.2, to: T.prepare, kind: 'phrase', lines: ['Une commune inventée,', 'des consignes réelles.'] },
  { from: T.prepare + 0.1, to: T.rain, kind: 'phrase', lines: ['Vous préparez votre foyer,', 'vos voisins et la commune…'] },
  { from: T.rain + 0.1, to: T.flood, kind: 'phrase', lines: ['… puis vous décidez quoi faire', 'quand le danger arrive.'] },
  { from: T.fire, to: T.fireCard, kind: 'phrase', lines: ["L'été venu, le feu arrive par le massif,", 'et le hameau doit partir.'] },
  { from: T.cloud, to: T.cloudCard, kind: 'phrase', lines: ['Un jeudi, la sirène retentit :', "cette fois, on ne part pas, on se met à l'abri."] },
  // La carte de fin reste jusqu'à la dernière image.
  { from: T.back + 1.4, to: T.end + 1, kind: 'fin', lines: ["Val-d'Aléa", 'Gratuit, sans compte ni inscription, dans votre navigateur.', 'valdalea.fr', 'Un jeu libre, sans publicité ni cookie.'] },
];

/**
 * Une décision de crise du jeu : son titre, comme dans le jeu, et ses choix, la bonne réponse jamais en premier.
 * @param answer le choix que fait le joueur du film ; par défaut, le bon
 */
function decision(content: ChapterContent, situationId: string, answer?: string): Pick<CardShot, 'title' | 'situation' | 'order' | 'answer'> & { length: number } {
  const crisis = content.crisis;
  const index = crisis?.situations.findIndex((situation) => situation.id === situationId) ?? -1;
  if (!crisis || index < 0) throw new Error(`Décision inconnue : ${situationId}`);
  const situation: Situation = crisis.situations[index];
  const right = situation.choices.find((choice) => choice.correct);
  if (!right) throw new Error(`Décision sans bonne réponse : ${situationId}`);
  const others = situation.choices.filter((choice) => !choice.correct).map((choice) => choice.id);
  if (answer && !situation.choices.some((choice) => choice.id === answer)) throw new Error(`Choix inconnu : ${answer}`);
  const chosen = answer ?? right.id;
  return {
    title: `${crisis.name} — décision ${index + 1} sur ${crisis.situations.length}`,
    situation,
    order: [others[0], right.id, ...others.slice(1)],
    answer: chosen,
    length: chosen === right.id ? CARD.length : CARD.wrong,
  };
}

/** Ce qu'affiche la barre du jeu pendant la crise d'un chapitre. */
function hudOf(content: ChapterContent, chapterId: string, sector: string, phase: 'vigilance' | 'crise'): Omit<HudShot, 'opacity'> {
  const situation = content.situation[phase];
  return {
    sector,
    chapter: CHAPTERS.find((chapter) => chapter.id === chapterId)?.title ?? chapterId,
    sky: situation.sky,
    vigilance: { level: situation.level, text: situation.indicator },
  };
}

/** Do, ré, mi… en numéros MIDI : la nappe est en ré majeur, et se pose sur ré à la fin. */
const CHORDS: readonly Chord[] = [
  // Ré, avec la neuvième : la commune, par beau temps.
  { at: 0, bass: 38, notes: [57, 62, 64, 66] },
  // Si mineur, sol majeur septième : la préparation, puis la pluie.
  { at: T.prepare, bass: 47, notes: [59, 62, 66, 69] },
  { at: T.flood, bass: 43, notes: [59, 62, 66, 67] },
  // La suspendu : le temps du voyage vers le feu.
  { at: T.toFire, bass: 45, notes: [57, 62, 64, 69] },
  { at: T.fireCard, bass: 47, notes: [59, 61, 66, 69] },
  { at: T.toCloud, bass: 43, notes: [55, 59, 62, 66] },
  // Mi mineur septième : l'attente, à l'abri.
  { at: T.cloudCard, bass: 40, notes: [55, 59, 62, 64] },
  { at: T.back, bass: 45, notes: [57, 61, 64, 69] },
  { at: T.back + 1.8, bass: 38, notes: [57, 62, 64, 66] },
];

export function reseaux(world: FilmWorld): Cut {
  const { commune } = world;
  const at = (placeId: string): Vec => {
    const place = findPlace(commune, placeId);
    if (!place) throw new Error(`Lieu inconnu : ${placeId}`);
    return place.pos;
  };
  const sectorName = (id: string): string => findSector(commune, id)?.name ?? id;

  // ------------------------------------------------------------- Décisions
  // Chacune s'ouvre à côté de ce qu'elle montre : la caméra laisse le lieu de l'autre côté.
  const cards = [
    { from: T.flood, side: 'droite' as const, ...decision(AUTOMNE, 'voiture') },
    // Le mauvais réflexe : faire le tour des pièces, pendant que le feu approche.
    { from: T.fireCard, side: 'gauche' as const, ...decision(ETE, 'feu-emporter', 'trier') },
    { from: T.cloudCard, side: 'droite' as const, ...decision(HIVER, 'nuage-ecole') },
  ];
  function cardAt(t: number): CardShot | null {
    for (const card of cards) {
      const opacity = shown(t, card.from, card.from + card.length, 0.35);
      if (opacity <= 0) continue;
      const pickAt = card.from + CARD.pick;
      return {
        opacity,
        side: card.side,
        title: card.title,
        situation: card.situation,
        order: card.order,
        answer: card.answer,
        answered: t >= pickAt,
        reveal: between(t, pickAt + 0.25, pickAt + 0.95),
      };
    }
    return null;
  }

  // ---------------------------------------------------------------- Caméra
  const center = points([
    key(0, OVERVIEW),
    key(T.dive, OVERVIEW),
    key(T.prepare - 0.6, { x: 2150, y: 2060 }),
    key(T.flood - 0.4, { x: 2280, y: 2070 }, linear),
    // La décision s'ouvre à droite : la maison et la voiture passent à gauche.
    key(T.flood + 0.6, { x: 2560, y: 2090 }),
    key(T.toFire, { x: 2580, y: 2095 }, linear),
    // Le feu descend de la forêt, au nord : la caméra le cadre au-dessus du hameau.
    key(T.fire, { x: 3880, y: 720 }),
    key(T.fireCard - 0.2, { x: 3870, y: 760 }, linear),
    // Celle du feu s'ouvre à gauche : la maison de Lucien passe à droite, le feu au-dessus.
    key(T.fireCard + 0.6, { x: 3590, y: 900 }),
    key(T.toCloud, { x: 3580, y: 910 }, linear),
    key(T.cloud, { x: 3760, y: 1880 }),
    key(T.cloudCard, { x: 3760, y: 1870 }, linear),
    key(T.back, { x: 3750, y: 1860 }, linear),
    key(T.back + 2.2, OVERVIEW),
  ]);
  const span = spans([
    key(0, OVERVIEW.span),
    key(T.dive, 4200, linear),
    key(T.prepare - 0.6, 1150),
    key(T.flood - 0.4, 1250, linear),
    key(T.flood + 0.6, 1300),
    key(T.toFire, 1330, linear),
    key((T.toFire + T.fire) / 2, 2600, out),
    key(T.fire, 1450),
    key(T.fireCard - 0.2, 1400, linear),
    key(T.fireCard + 0.6, 1500),
    key(T.toCloud, 1520, linear),
    key((T.toCloud + T.cloud) / 2, 1900, out),
    key(T.cloud, 1400),
    key(T.back, 1460, linear),
    key(T.back + 2.2, OVERVIEW.span),
  ]);

  // ------------------------------------------------------------------ Ciel
  const skyKeys: Array<Key<SkyId>> = [
    key(0, 'sec'),
    key(T.rain - 0.2, 'sec'),
    key(T.rain + 0.8, 'pluie'),
    key(T.rain + 1.8, 'forte-pluie'),
    key(T.toFire + 0.2, 'forte-pluie'),
    key(T.fire - 0.3, 'canicule'),
    key(T.fire + 1.5, 'canicule'),
    key(T.fireCard + 1.5, 'fumee'),
    key(T.toCloud + 0.2, 'fumee'),
    key(T.cloud - 0.3, 'froid'),
    key(T.back + 0.6, 'froid'),
    key(T.back + 1.8, 'sec'),
  ];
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
  // Aux niveaux du jeu : la crue de la décision de la voiture, le feu et le nuage de leurs décisions, un peu plus loin.
  const floodLevel = numbers([key(T.rain + 0.4, 0), key(T.flood, 1.15, inOut), key(T.toFire, 1.3, linear)]);
  const floodOpacity = numbers([key(T.toFire + 0.2, 1), key(T.fire - 0.4, 0)]);
  const fireLevel = numbers([key(T.toFire + 0.6, 0), key(T.fire, 0.4, linear), key(T.fireCard, 0.6, linear), key(T.toCloud, 0.85, linear)]);
  const fireOpacity = numbers([key(T.toCloud + 0.4, 1), key(T.cloud, 0)]);
  const plumeLevel = numbers([key(T.cloud - 0.6, 0), key(T.cloudCard, 0.95, out), key(T.back, 1, linear)]);
  const plumeOpacity = numbers([key(T.back + 0.6, 1), key(T.back + 2, 0)]);

  // ------------------------------------------------- Personnage et repères
  const toHome = walk(world, at('ecole'), at('domicile'), T.dive + 1.6);
  const atLucien = walk(world, at('lucien'), at('lucien'), 0);
  const atInes = walk(world, at('ines'), at('ines'), 0);
  const walker = (t: number): FilmFrame['player'] => (t < T.toFire + 0.5 ? toHome.at(t) : t < T.toCloud + 0.5 ? atLucien.at(t) : atInes.at(t));
  const actors = numbers([
    key(T.dive + 1.8, 0),
    key(T.dive + 2.8, 1),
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

  // ------------------------------------------------------- Barre du jeu
  const flood = hudOf(AUTOMNE, 'automne', sectorName('bas-bourg'), 'crise');
  const fire = hudOf(ETE, 'ete', sectorName('brandes'), 'vigilance');
  const cloud = hudOf(HIVER, 'hiver', sectorName('cite'), 'crise');
  const hudBase = steps([key(0, flood), key(T.toFire + 0.5, fire), key(T.toCloud + 0.5, cloud)]);
  const hudSky = steps<SkyId>([
    key(0, AUTOMNE.situation.preparation.sky),
    key(T.rain + 0.5, 'pluie'),
    key(T.rain + 1.4, 'forte-pluie'),
    key(T.toFire + 0.5, ETE.situation.vigilance.sky),
    key(T.fireCard + 1.2, ETE.situation.crise.sky),
    key(T.toCloud + 0.5, HIVER.situation.crise.sky),
  ]);
  const hudVigilance = steps([
    key(0, { level: AUTOMNE.situation.preparation.level, text: AUTOMNE.situation.preparation.indicator }),
    key(T.rain, { level: AUTOMNE.situation.vigilance.level, text: AUTOMNE.situation.vigilance.indicator }),
    key(T.rain + 1.4, flood.vigilance),
    key(T.toFire + 0.5, fire.vigilance),
    key(T.toCloud + 0.5, cloud.vigilance),
  ]);
  // La barre s'efface quand une décision s'ouvre : la fenêtre, dont le titre nomme la crise, prend sa place.
  const hudOpacity = numbers([
    key(T.prepare - 0.4, 0),
    key(T.prepare, 1),
    key(T.flood - 0.1, 1),
    key(T.flood + 0.25, 0),
    key(T.fire - 0.2, 0),
    key(T.fire + 0.2, 1),
    key(T.fireCard - 0.1, 1),
    key(T.fireCard + 0.25, 0),
    key(T.cloud - 0.2, 0),
    key(T.cloud + 0.2, 1),
    key(T.cloudCard - 0.1, 1),
    key(T.cloudCard + 0.25, 0),
  ]);

  // -------------------------------------------------------------- Bande-son
  const sound: SoundScript = {
    chords: CHORDS,
    // Légère tout du long : entière quand rien ne se passe, en retrait pendant les crises.
    bed: numbers([key(0, 0), key(2.5, 1, out), key(T.rain, 1), key(T.rain + 1.5, 0.7), key(T.back, 0.7), key(T.back + 1.5, 1), key(T.end - 2.2, 1), key(T.end, 0, linear)]),
    arpeggio: numbers([key(0.8, 0), key(3, 1), key(T.rain, 1), key(T.rain + 1.2, 0.35), key(T.cloud, 0.35), key(T.cloud + 0.5, 0), key(T.back + 0.5, 0), key(T.back + 2, 1), key(T.end - 1.5, 1), key(T.end, 0)]),
    // L'ambiance du jeu arrive avec la plongée, recule le temps des voyages et pendant qu'on lit une décision,
    // comme dans le jeu quand une fenêtre est ouverte, et s'en va avec la caméra, à la fin.
    ambience: (t) => {
      const present = between(t, T.dive, T.dive + 2.5) * (1 - between(t, T.back, T.back + 2.5));
      const travelling = Math.max(shown(t, T.toFire, T.fire, 0.6), shown(t, T.toCloud, T.cloud, 0.6));
      const reading = Math.max(...cards.map((card) => shown(t, card.from, card.from + card.length, 0.6)));
      return present * (1 - 0.6 * travelling) * (1 - 0.45 * reading);
    },
    // L'alerte sonne quand la Follette déborde, comme dans le jeu, un peu moins fort : ses notes carrées percent,
    // et il suffit qu'on l'entende par-dessus la pluie. La sirène, quand le nuage s'échappe.
    cues: [
      { at: T.rain + 1.4, cue: 'alerte', level: 0.6 },
      { at: T.cloud - 0.6, cue: 'sirene', level: 1 },
    ],
    // Des oiseaux, par beau temps : au début, et quand le calme revient.
    birds: [
      { at: T.dive + 0.6, song: 'flute', level: 0.7 },
      { at: T.dive + 2.4, song: 'deux-notes', level: 0.6 },
      { at: T.prepare + 0.4, song: 'ritournelle', level: 0.5 },
      { at: T.prepare + 1.9, song: 'flute', level: 0.4 },
      { at: T.back + 2.2, song: 'deux-notes', level: 0.5 },
      { at: T.back + 3.6, song: 'flute', level: 0.4 },
    ],
  };

  return {
    id: 'reseaux',
    title: 'Présentation pour les réseaux',
    width: 1920,
    height: 1080,
    fps: 30,
    duration: T.end,
    unit: 2.4,
    // Le titre sur la commune : l'image qu'on voit avant de lancer la vidéo.
    poster: 2,
    loop: false,
    sound,
    frame(t) {
      const c = center(t);
      const opacity = hudOpacity(t);
      const caption = CAPTIONS.find((entry) => t >= entry.from && t < entry.to);
      return {
        view: { x: c.x, y: c.y, span: span(t) },
        sky: skyAtTime(t),
        flood: { level: floodLevel(t), opacity: floodOpacity(t) },
        fire: { level: fireLevel(t), opacity: fireOpacity(t) },
        plume: { level: plumeLevel(t), opacity: plumeOpacity(t) },
        player: walker(t),
        actors: actors(t),
        hud: opacity > 0 ? { ...hudBase(t), sky: hudSky(t), vigilance: hudVigilance(t), opacity } : null,
        caption: caption ? { kind: caption.kind, lines: caption.lines, opacity: shown(t, caption.from, caption.to, caption.kind === 'fin' ? 0.8 : 0.45) } : null,
        card: cardAt(t),
      };
    },
  };
}

/** Les phrases du montage, pour les vérifier. */
export const RESEAUX_CAPTIONS = CAPTIONS;
