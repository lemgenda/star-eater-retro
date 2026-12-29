/**
 * Wingmen of Survival: a pickup calls one or two friendly ships for a few
 * seconds of play. They fight, cover or collect as their role says, can be
 * shot down, and fly off when their time is over.
 */
import { collect } from '../collectables/collectable-effects.ts';
import { wrapAngle } from '../core/math.ts';
import { add, distance, scale, sub, type Vec2 } from '../core/vec2.ts';
import { clampToArena } from '../world/arena.ts';
import { inPlay } from '../world/in-play.ts';
import type { System, WingmanState, World } from '../world/types.ts';
import { escort, headFor, rulePilot } from './wingman-pilots.ts';
import { takeHits } from './wingman-damage.ts';
import { useWeapons } from './wingman-weapons.ts';

/** Radians per second a wingman turns. */
const TURN = 9;

/** A Berserker breaks off with nothing left to fire, or almost no shield; it returns with both. */
function updateRetreat(world: World, w: WingmanState, dt: number): void {
  const rules = world.config.wingmen.retreat;
  const { health } = w;
  if (!world.config.wingmen.roles[w.role].allWeapons) return;
  const spent = (w.overheated > 0 || w.energy <= 0) && w.ionCooldown > 0;
  if (spent || health.shield < health.shieldMax * rules.belowShield) w.retreating = true;
  if (!w.retreating) return;
  health.shield = Math.min(health.shieldMax, health.shield + health.shieldMax * rules.shieldPerSecond * dt);
  if (health.shield >= health.shieldMax && w.energy >= 1 && w.overheated === 0) w.retreating = false;
}

function steer(world: World, w: WingmanState, move: Vec2, look: Vec2 | null, dt: number): void {
  const { speed, steering } = world.config.wingmen.ship;
  const wanted = scale(move, speed / Math.max(1, Math.hypot(move.x, move.y)));
  w.vel = add(w.vel, scale(sub(wanted, w.vel), Math.min(1, steering * dt)));
  w.pos = add(w.pos, scale(w.vel, dt));
  if (look === null || Math.hypot(look.x, look.y) === 0) return;
  const turn = wrapAngle(Math.atan2(look.y, look.x) - w.facing);
  w.facing = wrapAngle(w.facing + Math.sign(turn) * Math.min(Math.abs(turn), TURN * dt));
}

function pickUp(world: World, w: WingmanState): void {
  const { kinds } = world.config.rules.collectables;
  for (const item of world.collectables) {
    if (item.dead || item.fadeIn > 0 || distance(item.pos, w.pos) > world.config.rules.player.pickupRadius + kinds[item.kind].radius) continue;
    collect(world, item, true);
    w.tally.collected += 1;
  }
}

/** Returns whether it was shot down. */
function fly(world: World, w: WingmanState, place: number, dt: number): boolean {
  updateRetreat(world, w, dt);
  const controls = w.controls ?? rulePilot(world, w, place);
  steer(world, w, controls.move, controls.look, dt);
  w.pos = clampToArena(world.config.rules, w.pos, world.config.rules.player.hurtRadius).pos;
  useWeapons(world, w, controls, dt);
  if (w.role === 'pirate') pickUp(world, w);
  takeHits(world, w, dt);
  return w.dead;
}

/** Out over the nearer side of the arena, with the engines full on. */
function leave(world: World, w: WingmanState, dt: number): void {
  const side = w.pos.x < world.config.rules.arena.width / 2 ? -1 : 1;
  w.laser = null;
  const out = { x: side, y: -0.5 };
  steer(world, w, out, out, dt);
  w.leaving -= dt;
  if (w.leaving <= 0) w.dead = true;
}

export const wingmanSystem: System = {
  id: 'wingmen',
  update(world, dt) {
    const fighting = inPlay(world);
    world.wingmen.forEach((w, place) => {
      if (w.dead) return;
      w.prev = { ...w.pos };
      if (w.leaving > 0) {
        leave(world, w, dt);
        return;
      }
      if (!fighting) {
        w.laser = null;
        steer(world, w, headFor(world, w, escort(world, place)), null, dt);
        return;
      }
      if (fly(world, w, place, dt)) return;
      w.left -= dt;
      if (w.left <= 0) {
        w.leaving = world.config.wingmen.ship.leaveSeconds;
        if (world.wingmen.every((o) => o.dead || o.leaving > 0)) world.events.enqueue('wingmen:left', { role: w.role });
      }
    });
  },
};
