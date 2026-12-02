import { describe, expect, it } from 'vitest';
import { ASIDE, DECOR, dimmed, Ear, levelsOf, mixOf, nearness, SETTLE_AFTER, SETTLE_OVER, SETTLED, SILENCE, WHOLE, type Listening, type Mix } from '../src/audio/mix';
import { SKIES } from '../src/render/weather';

/** Sur les hauteurs, loin de tout : seul le temps qu'il fait s'entend. */
const away: Listening = { sky: SKIES.sec, height: 6, flood: 0, toForest: 2000, toPlant: 2000, fire: 0 };
const hear = (changes: Partial<Listening>) => mixOf({ ...away, ...changes });

describe('ambiance sonore', () => {
  it('ne fait rien entendre par temps calme, loin de tout', () => {
    expect(hear({})).toEqual({ rain: 0, wind: 0, water: 0, leaves: 0, birds: 0, industry: 0, fire: 0 });
  });

  it('fait entendre la pluie quand il pleut, et seulement alors', () => {
    expect(hear({ sky: SKIES.pluie }).rain).toBeGreaterThan(0);
    expect(hear({ sky: SKIES['forte-pluie'] }).rain).toBeGreaterThan(hear({ sky: SKIES.pluie }).rain);
  });

  it('réserve le vent aux moments où il se lève', () => {
    expect(hear({ sky: SKIES.sec }).wind).toBe(0);
    // La canicule dure tout un après-midi, et au-delà : pas de souffle continu. Le vent s'entend sous la fumée, pendant l'évacuation.
    expect(hear({ sky: SKIES.canicule }).wind).toBe(0);
    expect(hear({ sky: SKIES.fumee }).wind).toBeGreaterThan(0.3);
    expect(hear({ sky: SKIES.soir }).wind).toBeGreaterThan(0.3);
    expect(hear({ sky: SKIES['forte-pluie'] }).wind).toBeGreaterThan(hear({ sky: SKIES.pluie }).wind);
  });

  it('fait entendre la rivière près de l’eau, de moins en moins en s’éloignant', () => {
    const atBank = hear({ height: 0 }).water;
    const nearby = hear({ height: 0.8 }).water;
    expect(atBank).toBeGreaterThan(nearby);
    expect(nearby).toBeGreaterThan(0);
    expect(hear({ height: 6 }).water).toBe(0);
  });

  it('fait gronder la rivière en crue, jusque chez le joueur', () => {
    // La maison du joueur est à un peu moins d'un mètre au-dessus du niveau normal.
    const calm = hear({ height: 0.9 }).water;
    const flood = hear({ sky: SKIES['forte-pluie'], height: 0.9, flood: 1.6 }).water;
    expect(flood).toBeGreaterThan(calm * 2);
    expect(flood).toBeLessThanOrEqual(1);
  });

  it('fait chanter les oiseaux en forêt, de jour et par temps sec', () => {
    expect(hear({ toForest: 0 }).birds).toBe(1);
    expect(hear({ toForest: 150 }).birds).toBeGreaterThan(0);
    expect(hear({ toForest: 150 }).birds).toBeLessThan(1);
    expect(hear({ toForest: 400 }).birds).toBe(0);
    // Ils se taisent la nuit, et presque sous la pluie.
    expect(hear({ toForest: 0, sky: SKIES['nuit-pluie'] }).birds).toBe(0);
    expect(hear({ toForest: 0, sky: SKIES['forte-pluie'] }).birds).toBe(0);
    expect(hear({ toForest: 0, sky: SKIES.pluie }).birds).toBeLessThan(0.5);
  });

  it('fait bruire les feuillages en forêt, davantage quand le vent se lève', () => {
    expect(hear({ toForest: 0 }).leaves).toBeGreaterThan(0);
    expect(hear({ toForest: 0, sky: SKIES.soir }).leaves).toBeGreaterThan(hear({ toForest: 0 }).leaves);
  });

  it('fait entendre l’usine à son approche', () => {
    expect(hear({ toPlant: 0 }).industry).toBe(1);
    expect(hear({ toPlant: 200 }).industry).toBeGreaterThan(0);
    expect(hear({ toPlant: 500 }).industry).toBe(0);
  });

  it('fait entendre le feu de forêt de loin, et fait taire les oiseaux', () => {
    expect(hear({ toForest: 0, fire: 1 }).fire).toBe(1);
    expect(hear({ toForest: 450, fire: 1 }).fire).toBeCloseTo(0.5);
    expect(hear({ toForest: 450, fire: 0.5 }).fire).toBeLessThan(hear({ toForest: 450, fire: 1 }).fire);
    expect(hear({ toForest: 1200, fire: 1 }).fire).toBe(0);
    expect(hear({ toForest: 0, fire: 0 }).fire).toBe(0);
    expect(hear({ toForest: 0, fire: 1 }).birds).toBe(0);
  });

  it('mesure la proximité d’une source', () => {
    expect(nearness(0, 300)).toBe(1);
    expect(nearness(150, 300)).toBe(0.5);
    expect(nearness(900, 300)).toBe(0);
  });
});

/** Fait écouter le même mélange pendant `seconds`, comme le jeu le fait, quelques fois par seconde. */
function stay(ear: Ear, mix: Mix, seconds: number) {
  let presence = ear.listen(mix, 0);
  for (let t = 0; t < seconds; t += 0.5) presence = ear.listen(mix, 0.5);
  return presence;
}

describe('l’oreille se fait à ce qui ne change pas', () => {
  const rain: Mix = { ...SILENCE, rain: 0.6 };
  const whole = SETTLE_AFTER + SETTLE_OVER;

  it('entend d’abord tout, entier', () => {
    const ear = new Ear();
    expect(ear.listen(rain, 0)).toEqual(WHOLE);
    expect(stay(ear, rain, SETTLE_AFTER - 1).rain).toBe(1);
  });

  it('laisse s’effacer peu à peu une nappe qui dure, jusqu’à un fond', () => {
    const ear = new Ear();
    const halfway = stay(ear, rain, SETTLE_AFTER + SETTLE_OVER / 2).rain;
    expect(halfway).toBeLessThan(1);
    expect(halfway).toBeGreaterThan(SETTLED);
    expect(stay(ear, rain, whole).rain).toBeCloseTo(SETTLED);
    // Elle ne disparaît jamais.
    expect(stay(ear, rain, 600).rain).toBeCloseTo(SETTLED);
  });

  it('la fait revenir entière dès qu’on l’entend changer', () => {
    const ear = new Ear();
    stay(ear, rain, whole + 10);
    expect(ear.listen({ ...rain, rain: 1 }, 0.5).rain).toBe(1);
  });

  it('ne réveille pas les autres : la pluie à laquelle on s’est fait ne revient pas parce qu’on arrive à la rivière', () => {
    const ear = new Ear();
    stay(ear, rain, whole + 10);
    const atRiver = ear.listen({ ...rain, water: 0.35 }, 0.5);
    expect(atRiver.water).toBe(1);
    expect(atRiver.rain).toBeCloseTo(SETTLED);
  });

  it('ne se laisse pas tromper par un changement très lent : il finit par s’entendre', () => {
    const ear = new Ear();
    stay(ear, { ...SILENCE, water: 0.2 }, whole + 10);
    // La rivière monte, centimètre par centimètre.
    let presence = WHOLE;
    let woken = false;
    for (let water = 0.2; water <= 0.6; water += 0.01) {
      presence = ear.listen({ ...SILENCE, water }, 0.5);
      woken ||= presence.water === 1;
    }
    expect(woken).toBe(true);
  });

  it('n’use pas une nappe qui se tait : à son retour, on l’entend entière', () => {
    const ear = new Ear();
    stay(ear, SILENCE, 600);
    // On arrive en lisière : les feuillages s'entendent à peine, mais entiers.
    expect(ear.listen({ ...SILENCE, leaves: 0.05 }, 0.5).leaves).toBe(1);
  });

  it('oublie tout quand le son a été coupé', () => {
    const ear = new Ear();
    stay(ear, rain, whole + 10);
    ear.forget();
    expect(ear.listen(rain, 0.5)).toEqual(WHOLE);
  });
});

describe('niveaux de l’ambiance', () => {
  const sum = (levels: object): number => Object.values(levels).reduce((total: number, level) => total + (level as number), 0);
  const storm: Mix = { ...SILENCE, rain: 1, wind: 0.55 };
  const settled = dimmed(WHOLE, SETTLED);

  it('ne fait rien entendre quand il n’y a rien à entendre', () => {
    expect(sum(levelsOf(SILENCE))).toBe(0);
  });

  it('baisse le décor quand l’oreille s’y est faite, et encore pendant qu’on lit', () => {
    const whole = levelsOf(storm);
    const behind = levelsOf(storm, settled);
    const reading = levelsOf(storm, dimmed(settled, ASIDE));
    for (const source of ['patter', 'downpour', 'wind'] as const) {
      expect(behind[source]).toBeCloseTo(whole[source] * SETTLED);
      expect(reading[source]).toBeCloseTo(whole[source] * SETTLED * ASIDE);
    }
  });

  it('garde au danger son niveau : le grondement de la crue et le feu ne passent pas au second plan', () => {
    const flood: Mix = { ...storm, water: 1 };
    const fire: Mix = { ...SILENCE, wind: 0.5, leaves: 1, fire: 1 };
    const reading = dimmed(settled, ASIDE);
    expect(levelsOf(flood, reading).rumble).toBe(levelsOf(flood).rumble);
    expect(levelsOf(fire, reading).roar).toBe(levelsOf(fire).roar);
    expect(levelsOf(fire, reading).sparks).toBe(levelsOf(fire).sparks);
    // Le décor autour, lui, s'efface.
    expect(levelsOf(flood, reading).patter).toBeLessThan(levelsOf(flood).patter);
    expect(levelsOf(fire, reading).leaves).toBeLessThan(levelsOf(fire).leaves);
  });

  it('ne fait gronder la rivière que lorsqu’elle monte', () => {
    const calm = hear({ height: 0 });
    expect(levelsOf(calm).rumble).toBe(0);
    expect(levelsOf(calm).depth).toBeGreaterThan(0);
    const flood = hear({ sky: SKIES['forte-pluie'], height: 0, flood: 1.6 });
    expect(levelsOf(flood).rumble).toBeGreaterThan(levelsOf(flood).stream);
    // À son niveau normal, la rivière entière fait partie du décor.
    expect(sum(levelsOf(calm, settled))).toBeCloseTo(sum(levelsOf(calm)) * SETTLED);
  });

  it('tient la pluie la plus forte sous la crue et sous le feu', () => {
    const rain = levelsOf(storm);
    expect(rain.patter + rain.downpour).toBeLessThan(levelsOf({ ...SILENCE, water: 1 }).rumble);
    expect(rain.patter + rain.downpour).toBeLessThan(levelsOf({ ...SILENCE, fire: 1 }).roar);
  });

  it('tient tout le décor en retrait', () => {
    expect(DECOR).toBeLessThan(1);
    expect(levelsOf({ ...SILENCE, industry: 1 }).industry).toBeCloseTo(0.09 * DECOR);
  });
});
