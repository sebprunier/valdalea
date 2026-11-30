import { describe, expect, it } from 'vitest';
import { waterOnAdult } from '../src/ui/figures';

describe('repère de crue', () => {
  it("dit jusqu'où l'eau monterait sur un adulte de 1,70 m", () => {
    // Le repère du pont : 1,49 m au-dessus du quai.
    expect(waterOnAdult(1.49)).toBe('arriverait au menton');
    expect(waterOnAdult(1.4)).toBe('arriverait aux épaules');
    expect(waterOnAdult(1.2)).toBe('arriverait à la poitrine');
    expect(waterOnAdult(1)).toBe('arriverait à la taille');
    expect(waterOnAdult(0.7)).toBe('arriverait aux cuisses');
    expect(waterOnAdult(0.3)).toBe('arriverait aux genoux');
    expect(waterOnAdult(1.7)).toBe('passerait par-dessus la tête');
    expect(waterOnAdult(2.4)).toBe('passerait par-dessus la tête');
  });
});
