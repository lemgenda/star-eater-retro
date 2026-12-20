import { describe, expect, it } from 'vitest';
import { COLLECTABLE_KINDS } from '../../js/modules/config/schemas.ts';
import { PICKUP_EFFECTS } from '../../js/modules/collectables/pickup-effects.ts';
import { SHARED_SPAWN_RULES, passesSpawnRules } from '../../js/modules/collectables/spawn-rules.ts';
import { newWorld } from '../helpers/world.ts';
import { assetRegistry } from '../../js/modules/render/asset-registry.ts';

describe('pickup effect registry', () => {
  it('has one effect per collectable kind; only stars and bombs feed the combo', () => {
    expect(Object.keys(PICKUP_EFFECTS).sort()).toEqual([...COLLECTABLE_KINDS].sort());
    const noCombo = Object.entries(PICKUP_EFFECTS).filter(([, e]) => !e.combo).map(([k]) => k);
    expect(noCombo).toEqual([
      'redRocket',
      'starBlaster',
      'bullet',
      'ammoStorage',
      'bulletPack',
      'batteryPack',
      'batteryBank',
      'weldingSet',
      'hullPlate',
      'shieldUpgrade',
      'saveToken',
      'loadToken',
      'structuralElement',
      'armourPlate',
      'shieldGenerator',
      'engineParts',
      'starEnergy',
      'alienLaser',
    ]);
  });
});

describe('spawn rules', () => {
  it('requires every shared rule, starting with the level', () => {
    expect(SHARED_SPAWN_RULES).toHaveLength(4);
    const world = newWorld({ startLevel: 1 });
    expect(passesSpawnRules(world, 'redRocket')).toBe(false);
    world.run.level = 13;
    expect(passesSpawnRules(world, 'redRocket')).toBe(true);
  });
});


describe('style asset registry', () => {
  it('keeps Modern raster sprites disabled and maps Futuristic nested hulls and standard collectables', () => {
    expect(assetRegistry.ownIds('modern')).toEqual([]);
    const ids = assetRegistry.ownIds('futuristic');
    expect(ids).toContain('enemy-rammer-teal');
    expect(ids).toContain('enemy-beam-shooter-pink');
    expect(ids).toContain('boss-meteor-commander');
    expect(ids).toContain('boss-cosmic-horror');
    expect(ids).toContain('collectable-alien-laser');
    expect(ids).toContain('collectable-structural-element');
    expect(ids).toContain('collectable-welding-set');
    expect(new Set(ids).size).toBe(ids.length);
  });
});
