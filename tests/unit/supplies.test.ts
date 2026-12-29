import { describe, expect, it } from 'vitest';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { startRun } from '../../js/modules/simulation/simulation.ts';
import type { World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const pick = (world: World, kind: Parameters<typeof spawnCollectable>[1]): void => {
  collect(world, spawnCollectable(world, kind, { x: 100, y: 100 }));
};

/** An empty ship with room for this much hull, ammunition and energy. */
function emptied(world: World, room: { readonly hull: number; readonly bullets: number; readonly energy: number }): World {
  if (world.player.health !== null) Object.assign(world.player.health, { hull: 1, hullMax: room.hull });
  Object.assign(world.run.arsenal, { bullets: 0, capacity: room.bullets, energy: 0, energyCapacity: room.energy });
  return world;
}

function given(world: World): { hull: number | undefined; bullets: number; energy: number } {
  for (const kind of ['weldingSet', 'bulletPack', 'batteryPack'] as const) pick(world, kind);
  const { bullets, energy } = world.run.arsenal;
  return { hull: world.player.health === null ? undefined : world.player.health.hull - 1, bullets, energy };
}

const NEW_SHIP = { hull: 100, bullets: 50, energy: 50 };
const FULL_SHIP = { hull: 1000, bullets: 1000, energy: 5000 };

describe('supplies (spec 20.3)', () => {
  it('give a new Survival ship the fixed amounts', () => {
    expect(given(emptied(newWorld({ mode: 'endless' }), NEW_SHIP))).toEqual({ hull: 30, bullets: 5, energy: 50 });
  });

  it('give a full Survival ship a share of what it holds', () => {
    expect(given(emptied(newWorld({ mode: 'endless' }), FULL_SHIP))).toEqual({ hull: 100, bullets: 50, energy: 250 });
  });

  it('give whole bullets, never fewer than the fixed amount', () => {
    expect(given(emptied(newWorld({ mode: 'endless' }), { ...NEW_SHIP, bullets: 98 })).bullets).toBe(5);
    expect(given(emptied(newWorld({ mode: 'endless' }), { ...NEW_SHIP, bullets: 145 })).bullets).toBe(7);
  });

  it('keep the fixed amounts in the campaign', () => {
    expect(given(emptied(newWorld(), FULL_SHIP))).toEqual({ hull: undefined, bullets: 5, energy: 50 });
  });

  it('keep the fixed amounts in Santa Adventure', () => {
    const santa = startRun(config(), {
      seed: 7, mode: 'endless', assist: false, bonusPerk: false,
      santa: { skill: 10, presentRarity: 2, nickTokenRarity: 7, lives: 3, presents: 0 },
    });
    expect(given(emptied(santa, FULL_SHIP))).toEqual({ hull: 30, bullets: 5, energy: 50 });
  });
});
