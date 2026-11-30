import { describe, expect, it } from 'vitest';
import { facingOf } from '../src/render/player';

describe('personnage du joueur', () => {
  it('se tourne vers la plus proche des quatre directions : de face, de dos, de profil', () => {
    expect(facingOf(Math.PI / 2)).toBe('face');
    expect(facingOf(-Math.PI / 2)).toBe('dos');
    expect(facingOf(0)).toBe('droite');
    expect(facingOf(Math.PI)).toBe('gauche');
    // En diagonale, le haut et le bas l'emportent : on voit le visage, ou le dos.
    expect(facingOf(Math.PI / 4)).toBe('face');
    expect(facingOf(-Math.PI / 4)).toBe('dos');
    // Un peu plus près de l'horizontale : de profil.
    expect(facingOf(0.6)).toBe('droite');
    expect(facingOf(Math.PI - 0.6)).toBe('gauche');
  });
});
