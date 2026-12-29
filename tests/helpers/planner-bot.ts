/**
 * Planning test bot: tries a few moves on copies of the world and keeps the
 * one that loses no life and gathers the most. Each copy gets a fresh random
 * stream, so the bot plans with what a player can see on screen (positions,
 * telegraphs, timers) and never with the boss's future random choices.
 */
import { EventBus } from '../../js/modules/core/event-bus.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { distance } from '../../js/modules/core/vec2.ts';
import { Rng } from '../../js/modules/core/rng.ts';
import { stepWorld } from '../../js/modules/simulation/simulation.ts';
import type { GameEvents } from '../../js/modules/world/events.ts';
import type { InputSnapshot, World } from '../../js/modules/world/types.ts';
import { botInput, idleTime, RAY_RING, rayCaster } from '../../tooling/bot-pilot.ts';

/** Content shared with the config, read only: copied by reference. */
const SHARED = new Set(['config', 'def', 'entry']);
const DECIDE_EVERY = 6;
const HOLD = 18;
const HORIZON = 72;
const DIRECTIONS = 8;
const HIT_COST = 10_000;
const BOMB_GAIN = 400;
const PLAN_SALT = 0x9e3779b9;
/** Cost per pixel outside the ray ring when the boss may attack soon. */
const RING_COST = 4;
const RING_SOON = 1.5;

function copy(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Set) return new Set(value);
  if (Array.isArray(value)) return value.map(copy);
  const out: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(value)) out[key] = SHARED.has(key) ? field : copy(field);
  return out;
}

/** A world to try moves on: own state, own events, an unknown future. */
function rehearsal(world: World, salt: number): World {
  const out: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(world)) {
    if (key === 'rng' || key === 'events') continue;
    out[key] = SHARED.has(key) ? field : copy(field);
  }
  out['rng'] = new Rng((world.rng.state ^ PLAN_SALT ^ salt) >>> 0);
  out['events'] = new EventBus<GameEvents>();
  return out as unknown as World;
}

const steer = (x: number, y: number): InputSnapshot => ({ moveX: x, moveY: y, shieldPressed: false, ionPressed: false, fireHeld: false, beamHeld: false });

function nearestBomb(world: World): number {
  let best = Infinity;
  for (const c of world.collectables) {
    if (!c.dead && c.kind === 'azureBomb') best = Math.min(best, distance(c.pos, world.player.pos));
  }
  return best === Infinity ? 0 : best;
}

/** The Cosmic Ray is outrun only near the boss (F3): stay close when it may come. */
function outOfRing(world: World): number {
  const caster = rayCaster(world);
  if (caster === undefined || idleTime(caster) > RING_SOON) return 0;
  return Math.max(0, distance(world.player.pos, caster.pos) - RAY_RING) * RING_COST;
}

/** Play a candidate move, then the scripted bot, and score the outcome. */
function rollout(world: World, first: InputSnapshot | null, salt: number): number {
  const trial = rehearsal(world, salt);
  let hits = 0;
  let bombs = 0;
  trial.events.on('player:hit', () => {
    hits++;
  });
  trial.events.on('collectable:collected', (e) => {
    if (e.kind === 'azureBomb') bombs++;
  });
  for (let i = 0; i < HORIZON && hits === 0; i++) {
    stepWorld(trial, first !== null && i < HOLD ? first : botInput(trial), STEP);
  }
  return -hits * HIT_COST + bombs * BOMB_GAIN - nearestBomb(trial) * 0.5 - outOfRing(trial);
}

const held = new WeakMap<World, { input: InputSnapshot; left: number }>();

/** The scripted bot's move, or a better one found by rehearsing a few. */
export function plannedBotInput(world: World): InputSnapshot {
  const current = held.get(world);
  if (current !== undefined && current.left > 0) {
    current.left--;
    return current.input;
  }
  const scripted = botInput(world);
  let best = scripted;
  let bestScore = rollout(world, null, 0);
  for (let i = 0; i < DIRECTIONS; i++) {
    const a = (i / DIRECTIONS) * Math.PI * 2;
    const candidate = steer(Math.cos(a), Math.sin(a));
    const score = rollout(world, candidate, i + 1);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  held.set(world, { input: best, left: DECIDE_EVERY - 1 });
  return best;
}
