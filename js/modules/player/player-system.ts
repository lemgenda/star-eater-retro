/**
 * Player flight model and personal timers. The stick sets a heading: the
 * ship turns toward it at `physics.turnRate` and its thruster pushes along
 * the nose, scaled by how well the nose is aligned, so a turn while
 * burning carves an arc. Velocity carries over between ticks (inertia),
 * bleeds off through drag (stronger with the stick released: the inertial
 * dampers), gravity pulls constantly, and walls bounce the ship back.
 */
import { turnToward, wrapAngle } from '../core/math.ts';
import { valueOf } from '../endless/components.ts';
import { jetFactor } from '../endless/ship-mastery.ts';
import { recordUse } from '../mastery/mastery-tracker.ts';
import { clampToArena } from '../world/arena.ts';
import type { System, World } from '../world/types.ts';

/**
 * Endless: Maneuvering Thrusters multiply the coasting drag, so the ship
 * drifts less once the thrust stops (spec 20.3, P-04); 1 elsewhere.
 */
const driftDamping = (world: World): number => (world.run.mode === 'endless' ? valueOf(world, 'maneuveringThrusters') : 1);

/** The stick as a thrust command: length at most 1, mirrored while warped. */
function thrustCommand(world: World): { x: number; y: number } {
  const input = world.input;
  const flip = world.player.warped > 0 && !world.options.disableInversion ? -1 : 1;
  const x = input.moveX * flip;
  const y = input.moveY * flip;
  const len = Math.hypot(x, y);
  return len > 1 ? { x: x / len, y: y / len } : { x, y };
}

/** Advance heading, thrust and velocity by one tick; returns the new velocity. */
function fly(world: World, dt: number): { x: number; y: number } {
  const p = world.player;
  const physics = world.config.rules.physics;
  const command = thrustCommand(world);
  const amount = Math.min(1, Math.hypot(command.x, command.y));
  if (amount > 0) {
    const want = Math.atan2(command.y, command.x);
    p.facing = wrapAngle(turnToward(p.facing, want, physics.turnRate * dt));
    p.thrust = amount * Math.max(0, Math.cos(wrapAngle(want - p.facing)));
  } else {
    p.thrust = 0;
  }
  const jets = jetFactor(world);
  const push = p.thrust * physics.thrust * jets;
  let vx = p.vel.x + (Math.cos(p.facing) * push + physics.gravity.x) * dt;
  let vy = p.vel.y + (Math.sin(p.facing) * push + physics.gravity.y) * dt;
  const keep = Math.max(0, 1 - (amount > 0 ? physics.drag : physics.brakeDrag * driftDamping(world)) * dt);
  vx *= keep;
  vy *= keep;
  const speed = Math.hypot(vx, vy);
  const max = world.config.rules.player.maxSpeed * jets;
  if (speed > max) {
    vx *= max / speed;
    vy *= max / speed;
  }
  return { x: vx, y: vy };
}

export const playerSystem: System = {
  id: 'player',
  update(world, dt) {
    const p = world.player;
    p.invulnerable = Math.max(0, p.invulnerable - dt);
    p.starPower = Math.max(0, p.starPower - dt);
    p.glow = Math.max(0, p.glow - dt);
    p.warped = Math.max(0, p.warped - dt);
    p.sinceHit += dt;
    const phase = world.flow.phase;
    if (phase === 'gameOver' || phase === 'victory') {
      p.vel = { x: 0, y: 0 };
      p.thrust = 0;
      return;
    }
    const vel = fly(world, dt);
    // Rear Jets mastery: seconds of thrust during Endless play (spec 20.3).
    const playing = phase === 'active' || phase === 'bossFight';
    if (playing && world.run.mode === 'endless' && p.thrust > 0) recordUse(world, 'thrustSeconds', dt);
    const next = { x: p.pos.x + vel.x * dt, y: p.pos.y + vel.y * dt };
    const rules = world.config.rules;
    const clamped = clampToArena(rules, next, rules.player.hurtRadius);
    const bounce = rules.physics.wallBounce;
    p.vel = { x: clamped.hitX ? -vel.x * bounce : vel.x, y: clamped.hitY ? -vel.y * bounce : vel.y };
    p.pos = clamped.pos;
  },
};
