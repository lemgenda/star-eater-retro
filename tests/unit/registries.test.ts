import { describe, expect, it } from 'vitest';
import { COLLECTABLE_KINDS } from '../../js/modules/config/schemas.ts';
import { PICKUP_EFFECTS } from '../../js/modules/collectables/pickup-effects.ts';
import { SHARED_SPAWN_RULES, passesSpawnRules } from '../../js/modules/collectables/spawn-rules.ts';
import { newWorld } from '../helpers/world.ts';

describe('pickup effect registry', () => {
  it('has one effect per collectable kind; only stars and bombs feed the combo', () => {
    expect(Object.keys(PICKUP_EFFECTS).sort()).toEqual([...COLLECTABLE_KINDS].sort());
    const noCombo = Object.entries(PICKUP_EFFECTS).filter(([, e]) => !e.combo).map(([k]) => k);
    expect(noCombo).toEqual([
      'redRocket',
      'santaLife',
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
      'pilotToken',
      'structuralElement',
      'armourPlate',
      'shieldGenerator',
      'engineParts',
      'starEnergy',
      'alienLaser',
      'berserkerSupport',
      'sentinelSupport',
      'pirateSupport',
      'present',
      'nickToken',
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
