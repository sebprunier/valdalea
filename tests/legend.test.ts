import { describe, expect, it } from 'vitest';
import { paintLegendSample, type LegendSample } from '../src/render/painter';
import { LEGEND_GROUPS } from '../src/ui/legend';

/** Ce qu'un échantillon dessine : la suite des appels au contexte, et des réglages faits en chemin. */
function drawing(sample: LegendSample): string {
  const log: string[] = [];
  const values = new Map<PropertyKey, unknown>();
  // Ce que renvoient les appels (un dégradé, une mesure de texte…) : rien d'utile, mais qui se laisse utiliser, et vaut 0 dans un calcul.
  const anything: object = new Proxy(function () {}, { get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : anything), apply: () => anything });
  const ctx = new Proxy(
    {},
    {
      get: (_target, key) =>
        values.has(key)
          ? values.get(key)
          : (...args: unknown[]) => {
              log.push(`${String(key)}(${args.map((arg) => (typeof arg === 'number' ? arg.toFixed(1) : typeof arg === 'string' ? arg : typeof arg)).join(', ')})`);
              return anything;
            },
      set: (_target, key, value) => {
        log.push(`${String(key)} = ${String(value)}`);
        values.set(key, value);
        return true;
      },
    },
  ) as CanvasRenderingContext2D;
  paintLegendSample(ctx, sample, 128, 80);
  return log.join('\n');
}

describe('légende de la carte', () => {
  const entries = LEGEND_GROUPS.flatMap((group) => group.entries);

  it('chaque entrée a son propre échantillon', () => {
    const samples = entries.map(([sample]) => sample);
    expect(new Set(samples).size).toBe(samples.length);
  });

  it('deux entrées ne se dessinent jamais pareil : le camping n’a pas l’image du parking', () => {
    const drawn = new Map<string, string>();
    for (const [sample, label] of entries) {
      const image = drawing(sample);
      expect(drawn.get(image), `« ${label} » dessiné comme « ${drawn.get(image)} »`).toBeUndefined();
      drawn.set(image, label);
    }
  });
});
