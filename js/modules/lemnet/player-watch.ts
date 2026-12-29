/**
 * What the Admiral of LemNet has learnt about the player by watching: its
 * course, how it turns, where it likes to be and whether it flees. It keeps
 * this from round to round. Pure state; the same numbers go to a trained model.
 */
import { add, angleOf, distance, fromAngle, length, scale, sub, type Vec2 } from '../core/vec2.ts';
import { clampToArena } from '../world/arena.ts';
import type { World } from '../world/types.ts';

/** Seconds over which each habit is averaged. */
const MEMORY = { velocity: 0.4, turn: 0.8, home: 12, retreat: 10, side: 15 } as const;
/** Slower than this the player has no course. */
const MOVING = 20;
/** Radians per second that count as a turn. */
const TURNING = 0.3;
const PLAYER_RADIUS = 24;
const STEP = 0.25;

export interface PlayerWatch {
  velocity: Vec2;
  /** Radians per second, positive clockwise. */
  turn: number;
  /** The middle of where the player flies. */
  home: Vec2;
  /** How it moves when a ship is near: 1 always away from it, -1 always at it. */
  retreat: number;
  /** The side it turns to when it flees: 1 always right, -1 always left. */
  side: number;
  course: number | null;
  /** Its last movements and actions, one row at every order, the newest last. */
  readonly track: number[][];
}

/** The columns of a row of the track, -1 to 1 each. */
export const TRACK = ['x', 'y', 'velX', 'velY', 'noseX', 'noseY', 'shield', 'hull', 'shieldActive', 'ionPulse', 'laser', 'starPower'] as const;
/** Four seconds at four orders a second. */
export const TRACK_ROWS = 16;

export const newWatch = (): PlayerWatch => ({ velocity: { x: 0, y: 0 }, turn: 0, home: { x: 640, y: 360 }, retreat: 0, side: 0, course: null, track: [] });

const angleBetween = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

const toward = (old: number, now: number, dt: number, memory: number): number => old + (now - old) * Math.min(1, dt / memory);

export function watchPlayer(world: World, watch: PlayerWatch, dt: number): void {
  const { pos, vel } = world.player;
  watch.velocity = { x: toward(watch.velocity.x, vel.x, dt, MEMORY.velocity), y: toward(watch.velocity.y, vel.y, dt, MEMORY.velocity) };
  watch.home = { x: toward(watch.home.x, pos.x, dt, MEMORY.home), y: toward(watch.home.y, pos.y, dt, MEMORY.home) };
  const course = length(vel) > MOVING ? angleOf(vel) : null;
  const turn = course === null || watch.course === null ? 0 : angleBetween(watch.course, course) / dt;
  watch.turn = toward(watch.turn, Math.max(-Math.PI, Math.min(Math.PI, turn)), dt, MEMORY.turn);
  watch.course = course;
  const ships = world.enemies.filter((enemy) => !enemy.dead);
  if (course === null || ships.length === 0) return;
  const nearest = ships.reduce((a, b) => (distance(a.pos, pos) <= distance(b.pos, pos) ? a : b));
  const away = Math.cos(course - angleOf(sub(pos, nearest.pos)));
  watch.retreat = toward(watch.retreat, away, dt, MEMORY.retreat);
  if (away > 0 && Math.abs(turn) > TURNING) watch.side = toward(watch.side, Math.sign(turn), dt, MEMORY.side);
}

/** Writes down what the player does now. */
export function trackPlayer(world: World, watch: PlayerWatch): void {
  const { player, powers, run, config } = world;
  const { width, height } = config.rules.arena;
  const pool = player.health;
  const yes = (value: boolean): number => (value ? 1 : 0);
  watch.track.push([
    player.pos.x / (width / 2) - 1, player.pos.y / (height / 2) - 1, player.vel.x / (width / 2), player.vel.y / (height / 2),
    Math.cos(player.facing), Math.sin(player.facing),
    pool === null || pool.shieldMax === 0 ? 0 : pool.shield / pool.shieldMax, pool === null ? 0 : pool.hull / pool.hullMax,
    yes(powers.shield.status === 'active'), yes(powers.ring !== null), yes(run.arsenal.beam.status === 'firing'), yes(player.starPower > 0),
  ]);
  if (watch.track.length > TRACK_ROWS) watch.track.shift();
}

/** Where the player will be in `seconds` if it goes on as it does. */
export function whereSoon(world: World, watch: PlayerWatch, seconds: number): Vec2 {
  let pos = world.player.pos;
  const speed = length(watch.velocity);
  if (speed < MOVING) return pos;
  let course = angleOf(watch.velocity);
  for (let t = 0; t < seconds; t += STEP) {
    course += watch.turn * STEP;
    pos = clampToArena(world.config.rules, add(pos, scale(fromAngle(course), speed * STEP)), PLAYER_RADIUS).pos;
  }
  return pos;
}
