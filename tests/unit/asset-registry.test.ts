import { describe, expect, it } from 'vitest';
import { assetRegistry } from '../../js/modules/render/asset-registry.ts';

describe('style asset registry', () => {
  it('maps every active Futuristic collectable to its prepared sprite', () => {
    const expected = [
      'collectable-gold-star',
      'collectable-green-star',
      'collectable-blue-star',
      'collectable-purple-star',
      'collectable-red-rocket',
      'collectable-azure-bomb',
      'collectable-star-blaster',
      'collectable-bullet',
      'collectable-ammo-storage',
      'collectable-welding-set',
      'collectable-hull-plate',
      'collectable-shield-upgrade',
      'collectable-bullet-pack',
      'collectable-battery-pack',
      'collectable-battery-bank',
      'collectable-save-token',
      'collectable-load-token',
      'collectable-structural-element',
      'collectable-armour-plate',
      'collectable-shield-generator',
      'collectable-engine-parts',
      'collectable-star-energy',
      'collectable-alien-laser',
    ];
    const own = assetRegistry.ownIds('futuristic');
    expect(own).toEqual(expect.arrayContaining(expected));
    const gameplayShips = assetRegistry.ids().filter((id) => id.startsWith('boss-') || id.startsWith('enemy-'));
    expect(gameplayShips).toHaveLength(21);
    expect(own).toEqual(expect.arrayContaining(gameplayShips));
  });
});
