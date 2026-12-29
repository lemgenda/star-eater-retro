/**
 * Wingmen of Survival: a pickup calls one or two friendly ships for a few
 * seconds of play. They fight, cover or collect as their role says, can be
 * shot down, and fly off when their time is over.
 */
import { collect } from '../collectables/collectable-effects.ts';
import { wrapAngle } from '../core/math.ts';
import { add, distance, normalize, scale, sub, type Vec2 } from '../core/vec2.ts';
import { clampToArena } from '../world/arena.ts';
import { inPlay } from '../world/in-play.ts';
import type { System, WingmanState, World } from '../world/types.ts';
import { safeStep } from './danger.ts';
import { PILOTS } from './wingman-pilots.ts';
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

function steer(world: World, w: WingmanState, to: Vec2, look: number, dt: number): void {
  const { speed, steering } = world.config.wingmen.ship;
  const away = distance(w.pos, to);
  const wanted = scale(normalize(sub(to, w.pos)), Math.min(speed, away * 6));
  const share = Math.min(1, steering * dt);
  w.vel = add(w.vel, scale(sub(wanted, w.vel), share));
  w.pos = add(w.pos, scale(w.vel, dt));
  const turn = wrapAngle(look - w.facing);
  w.facing = wrapAngle(w.facing + Math.sign(turn) * Math.min(Math.abs(turn), TURN * dt));
}

function pickUp(world: World, w: WingmanState): void {
  const { kinds } = world.config.rules.collectables;
  for (const item of world.collectables) {
    if (item.dead || item.fadeIn > 0) continue;
    if (distance(item.pos, w.pos) <= world.config.rules.player.pickupRadius + kinds[item.kind].radius) collect(world, item, true);
  }
}

function fly(world: World, w: WingmanState, place: number, dt: number): void {
  const { roles } = world.config.wingmen;
  const radius = world.config.rules.player.hurtRadius;
  updateRetreat(world, w, dt);
  const orders = PILOTS[w.role](world, w, place);
  const goal = clampToArena(world.config.rules, orders.goal, radius).pos;
  // On the run even a Berserker looks where it flies.
  const next = safeStep(world, w.pos, goal, w.retreating ? 1 : roles[w.role].caution, radius);
  const at = orders.target?.pos ?? (Math.hypot(w.vel.x, w.vel.y) > 40 ? add(w.pos, w.vel) : null);
  steer(world, w, next, at === null ? w.facing : Math.atan2(at.y - w.pos.y, at.x - w.pos.x), dt);
  w.pos = clampToArena(world.config.rules, w.pos, radius).pos;
  useWeapons(world, w, orders.target, dt);
  if (w.role === 'pirate') pickUp(world, w);
  takeHits(world, w, dt);
}

/** Out over the nearer side of the arena, with the engines full on. */
function leave(world: World, w: WingmanState, dt: number): void {
  const side = w.pos.x < world.config.rules.arena.width / 2 ? -1 : 1;
  w.laser = null;
  steer(world, w, add(w.pos, { x: side * 400, y: -200 }), side < 0 ? -2.7 : -0.45, dt);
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
        steer(world, w, add(world.player.pos, { x: place % 2 === 0 ? 90 : -90, y: 30 }), w.facing, dt);
        return;
      }
      fly(world, w, place, dt);
      w.left -= dt;
      if (!w.dead && w.left <= 0) {
        w.leaving = world.config.wingmen.ship.leaveSeconds;
        if (world.wingmen.every((o) => o.dead || o.leaving > 0)) world.events.enqueue('wingmen:left', { role: w.role });
      }
    });
  },
};
