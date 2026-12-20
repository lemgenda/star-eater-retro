import { describe, expect, it } from 'vitest';
import { enemySpriteRotation } from '../../js/modules/render/entity-presenter.ts';

describe('Futuristic enemy sprite orientation', () => {
  it('keeps base-style vehicles on their +x sprite axis', () => {
    expect(enemySpriteRotation(0, 'retro')).toBe(0);
    expect(enemySpriteRotation(0, 'modern')).toBe(0);
  });

  it('rotates top-down Futuristic sprites from +y into the world heading', () => {
    expect(enemySpriteRotation(0, 'futuristic')).toBe(-Math.PI / 2);
    expect(enemySpriteRotation(Math.PI / 2, 'futuristic')).toBe(0);
    expect(enemySpriteRotation(Math.PI, 'futuristic')).toBe(Math.PI / 2);
  });
});
