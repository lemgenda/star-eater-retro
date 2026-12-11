import { describe, expect, it } from 'vitest';
import gameJson from '../../data/game.json';
import { engineLevel } from '../../js/modules/audio/engine-level.ts';
import { gameFileSchema } from '../../js/modules/config/schemas.ts';
import { playerSystem } from '../../js/modules/player/player-system.ts';
import { NO_INPUT, type InputSnapshot, type World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const DT = 1 / 120;
const physics = config().rules.physics;

function flying(): World {
  const w = newWorld();
  w.flow.phase = 'active';
  w.player.vel = { x: 0, y: 0 };
  return w;
}

function hold(w: World, input: Partial<InputSnapshot>, seconds: number): void {
  w.input = { ...NO_INPUT, ...input };
  for (let t = 0; t < seconds; t += DT) {
    w.player.prev = { ...w.player.pos };
    playerSystem.update(w, DT);
  }
}

describe('flight model', () => {
  it('turns toward the stick no faster than the turn rate', () => {
    const w = flying();
    const start = w.player.facing;
    hold(w, { moveX: 1 }, DT);
    expect(Math.abs(w.player.facing - start)).toBeCloseTo(physics.turnRate * DT, 6);
  });

  it('thrusts along the nose only as it lines up, so a turn carves an arc', () => {
    const w = flying();
    hold(w, { moveX: 1 }, DT);
    expect(w.player.thrust).toBeLessThan(0.1);
    hold(w, { moveX: 1 }, 0.5);
    expect(w.player.thrust).toBeCloseTo(1, 5);
    expect(w.player.vel.x).toBeGreaterThan(200);
  });

  it('keeps moving after the stick is released (inertia), then the dampers stop it', () => {
    const w = flying();
    hold(w, { moveX: 1 }, 0.6);
    const x = w.player.pos.x;
    hold(w, {}, 0.2);
    expect(w.player.thrust).toBe(0);
    expect(w.player.pos.x).toBeGreaterThan(x + 20);
    hold(w, {}, 3);
    expect(Math.abs(w.player.vel.x)).toBeLessThan(5);
  });

  it('falls slowly under gravity with no input', () => {
    const w = flying();
    const y = w.player.pos.y;
    hold(w, {}, 1);
    expect(w.player.vel.y).toBeGreaterThan(0);
    expect(w.player.pos.y).toBeGreaterThan(y);
  });

  it('never exceeds the top speed', () => {
    const w = flying();
    hold(w, { moveX: 1 }, 2);
    expect(Math.hypot(w.player.vel.x, w.player.vel.y)).toBeLessThanOrEqual(config().rules.player.maxSpeed + 1e-9);
  });

  it('bounces off walls, losing speed', () => {
    const w = flying();
    w.player.pos = { x: config().rules.arena.width - 20, y: 360 };
    w.player.facing = 0;
    w.player.vel = { x: 300, y: 0 };
    hold(w, {}, 0.1);
    expect(w.player.vel.x).toBeLessThan(0);
    expect(Math.abs(w.player.vel.x)).toBeLessThan(300 * physics.wallBounce + 1);
  });

  it('mirrors the stick while warped', () => {
    const w = flying();
    w.player.facing = 0;
    w.player.warped = 5;
    hold(w, { moveX: 1 }, 0.5);
    expect(w.player.vel.x).toBeLessThan(0);
  });

  it('drives the engine sound from thrust, not speed', () => {
    const w = flying();
    w.player.vel = { x: 300, y: 0 };
    expect(engineLevel(w)).toBe(0);
    w.player.thrust = 0.6;
    expect(engineLevel(w)).toBe(0.6);
  });

  it('rejects a wall bounce above 1 in the config', () => {
    const bad = { ...gameJson, physics: { ...gameJson.physics, wallBounce: 1.5 } };
    expect(gameFileSchema.safeParse(bad).success).toBe(false);
  });
});
