import { describe, expect, it } from 'vitest';
import { botInput } from '../../tooling/bot-pilot.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { distance } from '../../js/modules/core/vec2.ts';
import { WINGMAN_ROLES, type WingmanRole } from '../../js/modules/config/wingmen-schema.ts';
import { stepWorld } from '../../js/modules/simulation/simulation.ts';
import { newWorld as trainingWorld } from '../../tooling/training-run.ts';
import { callWingmen } from '../../js/modules/wingmen/call-wingmen.ts';
import { inPlay } from '../../js/modules/world/in-play.ts';
import type { World } from '../../js/modules/world/types.ts';
import { config } from '../helpers/world.ts';

/** A Survival fight with a ship that is halfway up, whose pilot does not die. */
function called(role: WingmanRole, seed = 7, level = 95): World {
  const world = trainingWorld(config(), 'endless', { seed, level, ship: 6 });
  for (let i = 0; i < 600 && !inPlay(world); i++) stepWorld(world, botInput(world), STEP);
  callWingmen(world, role);
  return world;
}

function fly(world: World, seconds: number, each: () => void = () => undefined): void {
  for (let i = 0; i < seconds / STEP; i++) {
    const { health } = world.player;
    if (health !== null) health.hull = health.hullMax;
    stepWorld(world, botInput(world), STEP);
    each();
  }
}

describe('wingmen of Survival', () => {
  it.each(WINGMAN_ROLES)('%s: the called ships arrive, stay their seconds of play and leave the field', (role) => {
    const { count, seconds } = config().wingmen.roles[role];
    const world = called(role);
    expect(world.wingmen).toHaveLength(count);
    // Their clock stands still outside the fight, as in the scenes of a boss.
    let fought = 0;
    let left: number | null = null;
    world.events.on('wingmen:left', () => { left = fought; });
    for (let i = 0; i < 120 && world.wingmen.length > 0; i++) {
      fly(world, 1, () => {
        for (const { health } of world.wingmen) health.hull = health.hullMax;
        if (inPlay(world)) fought += STEP;
      });
    }
    expect(world.wingmen).toHaveLength(0);
    expect(left).toBeCloseTo(seconds, 0);
  });

  it.each(['berserker', 'sentinel'] as const)('two %s ships do not fly on top of each other', (role) => {
    let close = 0;
    let ticks = 0;
    for (const seed of [7, 8, 9]) {
      const world = called(role, seed);
      fly(world, 2);
      fly(world, 12, () => {
        const [one, two] = world.wingmen;
        if (one === undefined || two === undefined || one.leaving > 0 || two.leaving > 0) return;
        ticks += 1;
        if (distance(one.pos, two.pos) < 36) close += 1;
      });
    }
    expect(ticks).toBeGreaterThan(300);
    expect(close / ticks).toBeLessThan(0.05);
  });

  it('lets the two of a team part when they fly to the same target', () => {
    const world = called('berserker');
    const [first, second] = world.wingmen;
    if (first === undefined || second === undefined) throw new Error('No team');
    first.pos = { x: 400, y: 600 };
    second.pos = { x: 425, y: 600 };
    fly(world, 0.5);
    expect(distance(first.pos, second.pos)).toBeGreaterThan(50);
  });

  it('pays nothing for what a wingman destroys', () => {
    const world = called('berserker', 7, 91);
    const paid: number[] = [];
    world.events.on('enemy:killed', (e) => { if (e.cause === 'wingman') paid.push(e.points); });
    fly(world, 18);
    expect(paid.length).toBeGreaterThan(0);
    expect(paid.every((points) => points === 0)).toBe(true);
  });
});
