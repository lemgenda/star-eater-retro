import { describe, expect, it } from 'vitest';
import { playerSystem } from '../../js/modules/player/player-system.ts';
import { newWorld } from '../helpers/world.ts';

describe('keyboard flight controls', () => {
  it('W fires the main thruster along the current heading', () => {
    const world = newWorld();
    world.player.facing = 0;
    world.player.vel = { x: 0, y: 0 };
    world.input = {
      moveX: 0,
      moveY: 0,
      turnX: 0,
      thrustHeld: true,
      brakeHeld: false,
      shieldPressed: false,
      ionPressed: false,
      fireHeld: false,
      beamHeld: false,
    };

    playerSystem.update(world, 0.1);

    expect(world.player.vel.x).toBeGreaterThan(0);
    expect(world.player.thrust).toBe(1);
    expect(world.player.facing).toBeCloseTo(0);
  });

  it('S fires reverse braking thrusters without changing the ship heading', () => {
    const world = newWorld();
    world.player.facing = 0;
    world.player.vel = { x: 100, y: 0 };
    world.input = {
      moveX: 0,
      moveY: 0,
      turnX: 0,
      thrustHeld: false,
      brakeHeld: true,
      shieldPressed: false,
      ionPressed: false,
      fireHeld: false,
      beamHeld: false,
    };

    playerSystem.update(world, 0.1);

    expect(world.player.vel.x).toBeLessThan(100);
    expect(world.player.facing).toBeCloseTo(0);
    expect(world.player.thrust).toBe(0);
    expect(world.player.braking).toBeCloseTo(0.8);
  });

  it('A and D rotate the ship in place without applying forward thrust', () => {
    const world = newWorld();
    world.player.facing = 0;
    world.player.vel = { x: 0, y: 0 };
    world.input = {
      moveX: 0,
      moveY: 0,
      turnX: -1,
      thrustHeld: false,
      brakeHeld: false,
      shieldPressed: false,
      ionPressed: false,
      fireHeld: false,
      beamHeld: false,
    };

    playerSystem.update(world, 0.1);

    expect(world.player.facing).toBeLessThan(0);
    expect(world.player.thrust).toBe(0);
  });
  it('continues rotating briefly after A or D is released', () => {
    const world = newWorld();
    world.player.facing = 0;
    world.player.vel = { x: 0, y: 0 };
    world.input = {
      moveX: 0,
      moveY: 0,
      turnX: -1,
      thrustHeld: false,
      brakeHeld: false,
      shieldPressed: false,
      ionPressed: false,
      fireHeld: false,
      beamHeld: false,
    };

    playerSystem.update(world, 1 / 60);
    const facingWhileSteering = world.player.facing;
    expect(world.player.turnVelocity).toBeLessThan(0);

    world.input = { ...world.input, turnX: 0 };
    playerSystem.update(world, 1 / 60);

    expect(world.player.facing).toBeLessThan(facingWhileSteering);
    expect(world.player.turnVelocity).toBeLessThan(0);
  });

});
