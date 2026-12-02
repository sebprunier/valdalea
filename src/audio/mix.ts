/**
 * Ce que l'on entend, d'après la situation du jeu : le temps qu'il fait, et les
 * lieux près desquels on se trouve. Calcul pur, sans son : c'est `sound.ts` qui
 * le fait entendre.
 *
 * Trois étapes : la situation donne un mélange (`mixOf`) ; l'oreille s'habitue à ce
 * qui ne change pas (`Ear`) ; le tout donne le niveau de chaque source (`levelsOf`).
 */

/** Niveau de chaque nappe d'ambiance, de 0 (silence) à 1. */
export interface Mix {
  rain: number;
  wind: number;
  /** La rivière. */
  water: number;
  /** Le bruissement des feuillages, en lisière et en forêt. */
  leaves: number;
  /** Les oiseaux de la forêt : de jour, par temps sec. */
  birds: number;
  /** L'usine : ronronnement et ventilation. */
  industry: number;
  /** Le feu de forêt : son souffle et ses crépitements. */
  fire: number;
}

export const SILENCE: Mix = { rain: 0, wind: 0, water: 0, leaves: 0, birds: 0, industry: 0, fire: 0 };

/** Ce dont dépend l'ambiance. */
export interface Listening {
  /** Pluie et vent du moment, de 0 à 1 ; lumière du jour, de 0 (nuit) à 1. */
  sky: { rain: number; wind: number; daylight: number };
  /** Altitude du joueur au-dessus du niveau normal de la rivière, en mètres. */
  height: number;
  /** Niveau de la crue, en mètres au-dessus du niveau normal. */
  flood: number;
  /** Distance du joueur à la forêt et à l'usine, en mètres (0 : il y est). */
  toForest: number;
  toPlant: number;
  /** Force du feu de forêt, de 0 (pas de feu, ou feu éteint) à 1. */
  fire: number;
}

/** Hauteur au-dessus de l'eau à partir de laquelle on n'entend plus la rivière, en mètres (environ 200 m de la berge). */
const RIVER_EARSHOT = 1.6;
/** Ce que la rivière fait entendre à son niveau normal, sur la berge. Au-delà, c'est la crue. */
const CALM_WATER = 0.35;
/** Niveau de crue où la rivière gronde au plus fort, en mètres. */
const ROAR = 1.6;
/** Distances, en mètres, au-delà desquelles on n'entend plus la forêt ni l'usine. */
const FOREST_EARSHOT = 300;
const PLANT_EARSHOT = 380;
/** Un feu de forêt s'entend de plus loin que le massif lui-même. */
const FIRE_EARSHOT = 900;

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Proximité d'une source : 1 quand on y est, 0 au-delà de sa portée. */
export function nearness(distance: number, earshot: number): number {
  return clamp01(1 - distance / earshot);
}

export function mixOf({ sky, height, flood, toForest, toPlant, fire }: Listening): Mix {
  // Plus on est près de l'eau, mieux on l'entend ; quand elle monte, elle se rapproche et elle gronde.
  const nearWater = clamp01(1 - (height - flood) / RIVER_EARSHOT);
  const swell = clamp01(flood / ROAR);
  const forest = nearness(toForest, FOREST_EARSHOT);
  return {
    rain: clamp01(sky.rain),
    wind: clamp01(sky.wind),
    water: nearWater * (CALM_WATER + (1 - CALM_WATER) * swell),
    // Les feuillages bruissent toujours un peu, davantage quand le vent se lève.
    leaves: forest * (0.45 + 0.55 * clamp01(sky.wind)),
    // Les oiseaux se taisent sous la pluie, la nuit, et quand la forêt brûle.
    birds: forest * (1 - clamp01(sky.rain)) * clamp01(sky.daylight) * (1 - clamp01(fire)),
    industry: nearness(toPlant, PLANT_EARSHOT),
    // Le feu est dans le massif : on l'entend d'autant mieux qu'on en est près.
    fire: clamp01(fire) * nearness(toForest, FIRE_EARSHOT),
  };
}

// ------------------------------------------------------------ L'habitude

/** Présence de chaque nappe : à 1, on l'entend entière ; en dessous, elle passe au second plan. */
export type Presence = Readonly<Record<keyof Mix, number>>;

export const WHOLE: Presence = { rain: 1, wind: 1, water: 1, leaves: 1, birds: 1, industry: 1, fire: 1 };

const LAYERS = Object.keys(WHOLE) as (keyof Mix)[];

/** Écart de niveau d'une nappe à partir duquel on l'entend changer. */
const NOTICEABLE = 0.12;
/** Une nappe qui ne change pas commence à s'effacer après ce délai, en secondes… */
export const SETTLE_AFTER = 20;
/** … et met ce temps à rejoindre son niveau de fond. */
export const SETTLE_OVER = 30;
/** Ce qu'il reste d'une nappe à laquelle l'oreille s'est faite. */
export const SETTLED = 0.4;
/** Ce qu'il reste du décor pendant qu'une fenêtre est ouverte : on lit, il passe derrière. */
export const ASIDE = 0.45;

/**
 * L'oreille se fait à un son qui ne change pas. Chaque nappe restée au même niveau s'efface peu à peu, jusqu'à
 * n'être plus qu'un fond ; elle revient entière dès qu'on l'entend changer : on s'approche de la rivière, la
 * pluie redouble. Les nappes vivent chacune leur vie : la pluie à laquelle on s'est fait ne revient pas parce
 * qu'on arrive près de l'usine.
 */
export class Ear {
  /** Le niveau de chaque nappe la dernière fois qu'on l'a entendue changer, et depuis combien de secondes. */
  private heard: Mix = SILENCE;
  private still: Record<keyof Mix, number> = { ...SILENCE };

  /**
   * À appeler régulièrement, avec le mélange du moment.
   *
   * @param seconds temps écoulé depuis l'appel précédent
   * @returns la présence de chaque nappe, de `SETTLED` à 1
   */
  listen(mix: Mix, seconds: number): Presence {
    const heard = { ...this.heard };
    const presence = { ...WHOLE };
    for (const layer of LAYERS) {
      const changed = Math.abs(mix[layer] - heard[layer]) > NOTICEABLE;
      if (changed) heard[layer] = mix[layer];
      // Une nappe qui se tait ne s'use pas : quand elle reviendra, on l'entendra entière.
      this.still[layer] = changed || mix[layer] <= 0 ? 0 : this.still[layer] + seconds;
      presence[layer] = 1 - (1 - SETTLED) * clamp01((this.still[layer] - SETTLE_AFTER) / SETTLE_OVER);
    }
    this.heard = heard;
    return presence;
  }

  /** Oublie tout : au retour du son, on l'entend comme la première fois. */
  forget(): void {
    this.heard = SILENCE;
    this.still = { ...SILENCE };
  }
}

/** La même présence, en retrait : toutes les nappes baissent ensemble. */
export function dimmed(presence: Presence, factor: number): Presence {
  const result = { ...presence };
  for (const layer of LAYERS) result[layer] *= factor;
  return result;
}

// ------------------------------------------------------------ Les niveaux

/**
 * Niveau du décor : un fond, sous les signaux du récit et sous le danger. Il vaut pour les nappes comme pour
 * les sons épars (un oiseau, un choc à l'usine).
 */
export const DECOR = 0.7;

/** Niveau de chaque source de l'ambiance, tel que `sound.ts` le règle. */
export interface Levels {
  /** La pluie : son crépitement, et le grondement de l'averse. */
  patter: number;
  downpour: number;
  wind: number;
  /** La rivière : son bruissement, et ce qu'elle a de grave à son niveau normal. */
  stream: number;
  depth: number;
  /** La crue : le grondement qui s'ajoute quand la rivière monte. */
  rumble: number;
  leaves: number;
  industry: number;
  /** Le feu de forêt : son souffle, et le bois qui crépite. */
  roar: number;
  sparks: number;
}

export const QUIET: Levels = { patter: 0, downpour: 0, wind: 0, stream: 0, depth: 0, rumble: 0, leaves: 0, industry: 0, roar: 0, sparks: 0 };

/**
 * Le niveau de chaque source. Le décor (la pluie, le vent, la rivière, les feuillages, l'usine) suit sa présence :
 * il s'efface quand l'oreille s'y est faite, ou pendant qu'on lit. Le danger, lui, garde son niveau : le
 * grondement de la crue et le feu ne passent jamais au second plan.
 */
export function levelsOf(mix: Mix, presence: Presence = WHOLE): Levels {
  const decor = (layer: keyof Mix): number => DECOR * presence[layer];
  // La part de la rivière qui tient à son niveau normal, et celle que la crue y ajoute.
  const calm = Math.min(mix.water, CALM_WATER);
  return {
    // La pluie reste sous les signaux, même au plus fort : la sirène et l'alerte doivent passer au-dessus.
    patter: 0.12 * mix.rain * decor('rain'),
    downpour: 0.17 * mix.rain * mix.rain * decor('rain'),
    // La rivière sert de repère : le vent, les feuillages et l'usine restent en dessous d'elle.
    wind: 0.13 * mix.wind * decor('wind'),
    stream: 0.22 * mix.water * decor('water'),
    depth: 0.5 * calm * calm * decor('water'),
    rumble: 0.5 * (mix.water * mix.water - calm * calm),
    leaves: 0.07 * mix.leaves * decor('leaves'),
    industry: 0.09 * mix.industry * decor('industry'),
    // Au plus fort, le feu s'entend autant que la rivière en crue.
    roar: 0.5 * mix.fire,
    sparks: 0.26 * mix.fire,
  };
}
