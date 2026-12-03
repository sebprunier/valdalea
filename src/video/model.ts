import type { Cue, Song } from '../audio/sound';
import type { Situation, SkyId, VigilanceLevel } from '../content/model';
import { distance, type Vec } from '../core/geometry';
import { WALK_SPEED } from '../game/constants';
import { SKIES } from '../render/weather';
import type { Commune } from '../world/model';
import type { Pathfinder } from '../world/pathfinding';
import { lerp } from './timeline';

/**
 * Un film du jeu : à chaque instant, une image de la carte, dessinée par le jeu lui-même (voir `filmMap`), avec
 * par-dessus ce que le jeu affiche autour (la barre du haut, et pour les réseaux, des phrases). Sans DOM : un montage
 * se vérifie sans navigateur.
 */

/** Ce que la caméra embrasse : le point qu'elle regarde, et la largeur de commune qu'elle montre, en mètres. */
export interface View {
  x: number;
  y: number;
  span: number;
}

/** Un danger sur la carte : où il en est, avec les niveaux mêmes du jeu, et combien on le voit (pour l'effacer en douceur). */
export interface HazardShot {
  level: number;
  opacity: number;
}

/** Le personnage du joueur, tel que le jeu le dessine. */
export interface Walker {
  x: number;
  y: number;
  /** Direction du regard, en radians (0 = est ; π/2 : face à la caméra). */
  facing: number;
  /** Avancement du cycle de marche. */
  phase: number;
  moving: boolean;
  running: boolean;
}

/** La barre du haut du jeu, réduite à ce qui situe l'image : où l'on est, le chapitre, le temps qu'il fait, la vigilance. */
export interface HudShot {
  opacity: number;
  sector: string;
  chapter: string;
  sky: SkyId;
  vigilance: { level: VigilanceLevel; text: string };
}

/**
 * Une phrase posée sur l'image, pour que le film se comprenne sans le son : le titre, une phrase en bas de l'image,
 * ou la carte de fin. Une ligne par élément de `lines`.
 */
export interface CaptionShot {
  kind: 'titre' | 'phrase' | 'fin';
  lines: readonly string[];
  opacity: number;
}

/**
 * Une décision de crise, dans la fenêtre du jeu : la situation, les choix, puis le choix fait, le verdict et ce qu'il
 * faut retenir. Le choix peut être mauvais : la fenêtre dit alors ce qui arrive, et ce qu'il fallait répondre.
 */
export interface CardShot {
  opacity: number;
  /** Le côté de l'image où elle s'ouvre : la caméra laisse ce qu'elle montre de l'autre côté. */
  side: 'gauche' | 'droite';
  /** Comme dans le jeu : « La crue — décision 3 sur 6 ». */
  title: string;
  situation: Situation;
  /** L'ordre des choix à l'écran (le jeu les mélange) : leurs identifiants. */
  order: readonly string[];
  /** Le choix que fait le joueur du film : le bon, ou un autre. */
  answer: string;
  /** Le choix est fait : il est marqué, les autres s'effacent. */
  answered: boolean;
  /** De 0 à 1 : les autres choix s'effacent, puis le verdict et ce qu'il faut retenir apparaissent. */
  reveal: number;
}

export interface FilmFrame {
  view: View;
  /** Le ciel : celui du jeu, ou entre deux (le voile et la pluie se fondent de l'un à l'autre). */
  sky: { from: SkyId; to: SkyId; mix: number };
  flood: HazardShot;
  fire: HazardShot;
  plume: HazardShot;
  player: Walker | null;
  /** Opacité de ce qui se dessine par-dessus le plan, les repères des lieux et le personnage : vus de haut, on les efface. */
  actors: number;
  hud: HudShot | null;
  caption: CaptionShot | null;
  card: CardShot | null;
}

/** Un montage : un film d'une durée, d'une taille et d'une cadence données. */
export interface Cut {
  /** Son nom dans l'adresse de la page de tournage, et dans le nom des fichiers produits. */
  id: string;
  /** Ce qu'il est, en quelques mots. */
  title: string;
  width: number;
  height: number;
  fps: number;
  /** Durée, en secondes. */
  duration: number;
  /**
   * Taille de ce qui se dessine par-dessus le plan (repères, personnage, pluie, barre du haut) : combien de pixels de
   * la vidéo pour un pixel d'écran du jeu. La vidéo est souvent montrée plus petite qu'elle n'est : ce qui s'y lit
   * doit y être grand.
   */
  unit: number;
  /** L'instant de l'image d'attente, montrée avant que la vidéo ne démarre. */
  poster: number;
  /** La vidéo tourne en boucle : sa dernière image rejoint la première. */
  loop: boolean;
  frame(t: number): FilmFrame;
  /** Sa bande-son ; sans elle, la vidéo est muette. */
  sound?: SoundScript;
}

/** Un accord de la nappe de fond, à partir d'un instant : sa basse et ses notes, en numéros MIDI (60 : le do du milieu). */
export interface Chord {
  at: number;
  bass: number;
  notes: readonly number[];
}

/**
 * La bande-son d'un montage. Une nappe de fond, légère, tout du long : des accords tenus, et quelques notes
 * égrenées. Par-dessus, l'ambiance du jeu, telle qu'on l'entendrait là où regarde la caméra (la pluie, la
 * rivière, le feu, l'usine), et ses signaux (l'alerte, la sirène) et ses oiseaux, aux moments où ils ont un sens.
 */
export interface SoundScript {
  chords: readonly Chord[];
  /** Niveau de la nappe, de 0 à 1 : elle arrive au début et s'éteint à la fin. */
  bed(t: number): number;
  /** Niveau des notes égrenées par-dessus la nappe, de 0 à 1. */
  arpeggio(t: number): number;
  /** Ce qu'on entend de l'ambiance du jeu, de 0 (rien) à 1 (comme dans le jeu). */
  ambience(t: number): number;
  /** Les signaux du jeu, et leur niveau (1 : comme dans le jeu). */
  cues: ReadonlyArray<{ at: number; cue: Cue; level: number }>;
  birds: ReadonlyArray<{ at: number; song: Song; level: number }>;
}

/** Ce dont un montage a besoin du jeu : la commune, et de quoi y tracer un itinéraire. */
export interface FilmWorld {
  commune: Commune;
  pathfinder: Pathfinder;
}

export type Rgba = readonly [number, number, number, number];

/** Le voile d'un ciel du jeu (`rgb(30 40 70 / 26%)`), en composantes, l'opacité de 0 à 1. */
export function veilOf(sky: SkyId): Rgba {
  const match = /^rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)$/.exec(SKIES[sky].veil);
  if (!match) throw new Error(`Voile illisible : ${SKIES[sky].veil}`);
  return [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4]) / 100];
}

/**
 * Le ciel entre deux ciels du jeu : le voile, en couleur CSS, et l'intensité de la pluie. Un voile transparent
 * n'a pas de couleur : c'est celle de l'autre qui apparaît, sans passer par une teinte de hasard.
 */
export function skyAt(from: SkyId, to: SkyId, mix: number): { veil: string; rain: number } {
  const a = veilOf(from);
  const b = veilOf(to);
  const opacity = lerp(a[3], b[3], mix);
  const weight = opacity === 0 ? mix : (b[3] * mix) / (a[3] * (1 - mix) + b[3] * mix);
  const channel = (i: number): number => Math.round(lerp(a[i], b[i], weight));
  return { veil: `rgb(${channel(0)} ${channel(1)} ${channel(2)} / ${Math.round(opacity * 1000) / 10}%)`, rain: lerp(SKIES[from].rain, SKIES[to].rain, mix) };
}

/**
 * Le personnage qui suit un itinéraire du jeu, d'un point à un autre, à la vitesse de la marche du jeu. Avant de
 * partir, il attend au départ ; arrivé, il se tourne vers la caméra, comme dans le jeu quand il arrive devant un lieu.
 * @param start l'instant du départ, en secondes
 */
export function walk(world: FilmWorld, from: Vec, to: Vec, start: number, speed = WALK_SPEED): { at(t: number): Walker; arrival: number } {
  const path = [from, ...world.pathfinder.findPath(from, to)];
  const lengths = [0];
  for (let i = 1; i < path.length; i++) lengths.push(lengths[i - 1] + distance(path[i - 1], path[i]));
  const total = lengths[lengths.length - 1];
  const arrival = start + total / speed;
  const facingDown = Math.PI / 2;
  return {
    arrival,
    at(t) {
      const walked = Math.min(total, Math.max(0, (t - start) * speed));
      const moving = t > start && t < arrival;
      let i = 1;
      while (i < path.length - 1 && lengths[i] < walked) i++;
      const a = path[i - 1] ?? from;
      const b = path[i] ?? from;
      const leg = lengths[i] - lengths[i - 1] || 1;
      const u = Math.min(1, Math.max(0, (walked - lengths[i - 1]) / leg));
      const facing = moving ? Math.atan2(b.y - a.y, b.x - a.x) : facingDown;
      // Comme dans le jeu, le pas avance avec la distance parcourue.
      return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u), facing, phase: walked * 0.1, moving, running: false };
    },
  };
}
