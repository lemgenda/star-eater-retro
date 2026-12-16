/**
 * Player flight model and personal timers. Analog input sets a heading;
 * keyboard flight uses the shared sandbox-style inertial steering and
 * independent forward/reverse thrusters. Velocity carries over between
 * ticks, gravity pulls constantly, and walls bounce the ship back.
 */
import { turnToward, wrapAngle } from '../core/math.ts';
import { clampToArena } from '../world/arena.ts';
import type { System, World } from '../world/types.ts';
import { coastDrag } from '../endless/components.ts';
import { countThrust, jetsMultiplier } from '../endless/ship-mastery.ts';
import { stepShipFlight } from '../../../shared/ship-flight-physics.js';
import { shipFlightSettings } from '../../../shared/ship-flight-settings.ts';

/** The stick as a thrust command: length at most 1, mirrored while warped. */
function thrustCommand(world: World): { x: number; y: number } {
  const input = world.input;
  const flip = world.player.warped > 0 && !world.options.disableInversion ? -1 : 1;
  const x = input.moveX * flip;
  const y = input.moveY * flip;
  const len = Math.hypot(x, y);
  return len > 1 ? { x: x / len, y: y / len } : { x, y };
}

/** Keyboard flight model, using the same deterministic physics as the standalone sandbox. */
function flyWithFlightControls(world: World, dt: number): { x: number; y: number } {
  const p = world.player;
  const physics = world.config.rules.physics;
  const flip = p.warped > 0 && !world.options.disableInversion ? -1 : 1;
  const thrust = world.input.thrustHeld ? flip : 0;
  const brake = world.input.brakeHeld ? flip : 0;
  const jets = jetsMultiplier(world);
  const drag = thrust !== 0 || brake !== 0 ? coastDrag(world, physics.drag) : physics.brakeDrag;
  const flightConfig = shipFlightSettings.flight;
  const driftPct = flightConfig.driftPct * Math.exp(-(drag - physics.drag) / 2.2);
  const step = stepShipFlight(
    {
      angle: p.facing,
      angularVelocity: p.turnVelocity,
      vx: p.vel.x,
      vy: p.vel.y,
    },
    {
      steer: (world.input.turnX ?? 0) * flip,
      thrust,
      brake,
    },
    {
      turnSpeed: flightConfig.turnSpeed,
      spinInertia: flightConfig.spinInertia,
      zeroG: flightConfig.zeroG,
      driftPct,
      acceleration: flightConfig.acceleration * jets,
      brakeRatio: flightConfig.brakeRatio,
      maxSpeed: flightConfig.maxSpeed * jets,
      gravityX: physics.gravity.x,
      gravityY: physics.gravity.y,
    },
    dt,
  );
  p.facing = wrapAngle(step.angle);
  p.turnVelocity = step.angularVelocity;
  p.thrust = step.thrustOutput;
  p.braking = step.brakeOutput;
  return { x: step.vx, y: step.vy };
}
/** Advance heading, thrust and velocity by one tick; returns the new velocity. */
function fly(world: World, dt: number): { x: number; y: number } {
  const p = world.player;
  p.turnVelocity = 0;
  p.braking = 0;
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
  // Rear Jets scale thrust and top speed alike, in Endless only (P-07).
  const jets = jetsMultiplier(world);
  const push = p.thrust * physics.thrust * jets;
  let vx = p.vel.x + (Math.cos(p.facing) * push + physics.gravity.x) * dt;
  let vy = p.vel.y + (Math.sin(p.facing) * push + physics.gravity.y) * dt;
  const keep = Math.max(0, 1 - (amount > 0 ? coastDrag(world, physics.drag) : physics.brakeDrag) * dt);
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
      p.turnVelocity = 0;
      p.braking = 0;
      p.thrust = 0;
      return;
    }
    const analogActive = world.input.moveX !== 0 || world.input.moveY !== 0;
    const keyboardFlight = !analogActive && (
      (world.input.turnX ?? 0) !== 0 ||
      world.input.thrustHeld === true ||
      world.input.brakeHeld === true ||
      Math.abs(p.turnVelocity) > 0.001
    );
    const vel = keyboardFlight ? flyWithFlightControls(world, dt) : fly(world, dt);
    countThrust(world, dt);
    const next = { x: p.pos.x + vel.x * dt, y: p.pos.y + vel.y * dt };
    const rules = world.config.rules;
    const clamped = clampToArena(rules, next, rules.player.hurtRadius);
    const bounce = rules.physics.wallBounce;
    p.vel = { x: clamped.hitX ? -vel.x * bounce : vel.x, y: clamped.hitY ? -vel.y * bounce : vel.y };
    p.pos = clamped.pos;
  },
};
