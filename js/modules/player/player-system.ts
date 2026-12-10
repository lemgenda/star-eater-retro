/** Player movement and personal timers (spec Section 5). */
import { approachFactor, lerp, wrapAngle } from '../core/math.ts';
import { clampToArena, wallDistance } from '../world/arena.ts';
import type { System, World } from '../world/types.ts';

export function desiredVelocity(world: World): { x: number; y: number } {
  const input = world.input;
  let x = input.moveX;
  let y = input.moveY;
  if (world.player.warped > 0 && !world.options.disableInversion) {
    x = -x;
    y = -y;
  }
  const len = Math.hypot(x, y);
  const max = world.config.rules.player.maxSpeed;
  return len > 1 ? { x: (x / len) * max, y: (y / len) * max } : { x: x * max, y: y * max };
}

export const playerSystem: System = {
  id: 'player',
  update(world, dt) {
    const p = world.player;
    const rules = world.config.rules.player;
    p.invulnerable = Math.max(0, p.invulnerable - dt);
    p.starPower = Math.max(0, p.starPower - dt);
    p.glow = Math.max(0, p.glow - dt);
    p.warped = Math.max(0, p.warped - dt);
    p.sinceHit += dt;
    const phase = world.flow.phase;
    if (phase === 'gameOver' || phase === 'victory') {
      p.vel = { x: 0, y: 0 };
      return;
    }
    const target = desiredVelocity(world);
    const moving = target.x !== 0 || target.y !== 0;
    const nearWall = wallDistance(world.config.rules, p.pos) < rules.wallSlowZone;
    const tau = moving ? rules.accelTau : nearWall ? rules.wallDecelTau : rules.decelTau;
    const k = approachFactor(dt, tau);
    p.vel = { x: lerp(p.vel.x, target.x, k), y: lerp(p.vel.y, target.y, k) };
    const next = { x: p.pos.x + p.vel.x * dt, y: p.pos.y + p.vel.y * dt };
    const clamped = clampToArena(world.config.rules, next, rules.hurtRadius);
    if (clamped.hitX) p.vel = { x: 0, y: p.vel.y };
    if (clamped.hitY) p.vel = { x: p.vel.x, y: 0 };
    p.pos = clamped.pos;
    if (Math.hypot(p.vel.x, p.vel.y) > 10) {
      const targetAngle = Math.atan2(p.vel.y, p.vel.x);
      p.facing = wrapAngle(p.facing + wrapAngle(targetAngle - p.facing) * rules.facingSmoothing);
    }
  },
};
