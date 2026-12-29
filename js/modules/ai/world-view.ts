/**
 * What the AI model sees of the world: 16 values of the ship and the 32
 * nearest things in 8 columns, the shape its files are trained on, and beside
 * them the state of the run (`status`), which a wider model can take as well.
 * The game (F9 on the development server) and the training
 * (scripts/training-bridge.ts) both look through this one module.
 */
import { shieldStats } from '../powerups/powerup-system.ts';
import { beamEnd, isBeamLive, isHazardLive } from '../combat/spawn.ts';
import type { CollectableKind } from '../config/schemas.ts';
import { FIELD_MISSION_IDS } from '../config/endless-schema.ts';
import { isTarget } from '../bosses/boss-target.ts';
import type { Vec2 } from '../core/vec2.ts';
import { levelProgress } from '../endless/mission-flow.ts';
import type { BeamState, BossState, CollectableState, EnemyState, HazardShape, HazardState, World } from '../world/types.ts';
import { inPlay } from '../world/in-play.ts';

export interface AgentObservation {
  ego: number[];
  entities: number[][];
  entity_mask: number[];
  status: number[];
}

const MAX_ENTITIES = 32;
/** Seconds beyond this look the same to the model. */
const HORIZON = 2;
const FULL_HP = 5;
export const LEVELS = 10;
/** One minute of the game, as long as an episode of the training always was. */
export const EPISODE_TICKS = 3600;
export const CROWD = 16;
export const LOOT = 8;
/** An announced Gold Star is worth less than one that is there. */
const ANNOUNCED = 0.5;
const EYE = 2;

/** Columns 4 and 5 say what a row is. */
const HOSTILE = [1, 0] as const;
const DEADLY = [0, 1] as const;
const LOOTABLE = [-1, 0] as const;

export const soon = (seconds: number): number => Math.min(HORIZON, Math.max(0, seconds));
export const share = (value: number, full: number): number => (full > 0 ? Math.min(1, Math.max(0, value / full)) : 0);

/** What picking it up is worth to the model: a Gold Star 1, everything else 2. */
export const collectableValue = (kind: CollectableKind): number => (kind === 'goldStar' ? 1 : 2);

const nearestIn = (p: Vec2, x: number, y: number, w: number, h: number): Vec2 => ({
  x: Math.min(x + w, Math.max(x, p.x)),
  y: Math.min(y + h, Math.max(y, p.y)),
});

/** The point of a danger zone nearest to `p`; `p` itself inside the zone. */
function nearestOfShape(shape: HazardShape, p: Vec2, width: number): Vec2 {
  switch (shape.type) {
    case 'circle': {
      const away = Math.hypot(p.x - shape.x, p.y - shape.y);
      if (away <= shape.r) return p;
      return { x: shape.x + ((p.x - shape.x) / away) * shape.r, y: shape.y + ((p.y - shape.y) / away) * shape.r };
    }
    case 'rect':
      return nearestIn(p, shape.x, shape.y, shape.w, shape.h);
    case 'band': {
      // Two strips with a gap between them.
      const y = shape.y - shape.h / 2;
      const right = shape.gapX + shape.gapW;
      const a = nearestIn(p, 0, y, shape.gapX, shape.h);
      const b = nearestIn(p, right, y, Math.max(0, width - right), shape.h);
      return Math.hypot(p.x - a.x, p.y - a.y) <= Math.hypot(p.x - b.x, p.y - b.y) ? a : b;
    }
  }
}

function nearestOfBeam(beam: BeamState, p: Vec2): Vec2 {
  const end = beamEnd(beam);
  const dx = end.x - beam.origin.x;
  const dy = end.y - beam.origin.y;
  const length2 = dx * dx + dy * dy;
  const t = length2 === 0 ? 0 : Math.min(1, Math.max(0, ((p.x - beam.origin.x) * dx + (p.y - beam.origin.y) * dy) / length2));
  return { x: beam.origin.x + dx * t, y: beam.origin.y + dy * t };
}

/** Seconds until an enemy can hurt again: 0 while it winds up or attacks. */
function enemyWait(e: EnemyState): number {
  if (e.attack.phase === 'windup' || e.attack.phase === 'active') return 0;
  return Math.max(e.attack.cooldown, e.frozen, e.spawning);
}

const bossWait = (b: BossState): number => (b.running === null ? Math.max(b.cooldown, b.transition, b.vulnerable) : 0);

export class Field {
  readonly #from: Vec2;
  readonly #halfW: number;
  readonly #halfH: number;
  readonly #rows: { dist: number; row: number[]; friend: boolean }[] = [];

  constructor(from: Vec2, halfW: number, halfH: number) {
    this.#from = from;
    this.#halfW = halfW;
    this.#halfH = halfH;
  }

  /** `a`: health, seconds left or value; `b`: seconds of warning (negative), wait or size. */
  add(at: Vec2, vel: Vec2 | null, kind: readonly [number, number], a: number, b: number, friend = false): void {
    const dx = (at.x - this.#from.x) / this.#halfW;
    const dy = (at.y - this.#from.y) / this.#halfH;
    this.#rows.push({ dist: Math.hypot(dx, dy), row: [dx, dy, (vel?.x ?? 0) / this.#halfW, (vel?.y ?? 0) / this.#halfH, kind[0], kind[1], a, b], friend });
  }

  /** A friendly ship; it comes before everything else, however far it is. */
  friend(at: Vec2, vel: Vec2, kind: readonly [number, number], a: number, b: number): void {
    this.add(at, vel, kind, a, b, true);
  }

  /** A beam or danger zone: a negative last column counts down to the moment it can hurt. */
  zone(at: Vec2, zone: BeamState | HazardState, live: boolean): void {
    this.add(at, null, DEADLY, soon(zone.telegraph + zone.active - zone.age), live ? 0 : -soon(zone.telegraph - zone.age));
  }

  nearest(): Pick<AgentObservation, 'entities' | 'entity_mask'> {
    const rows = this.#rows.sort((a, b) => Number(b.friend) - Number(a.friend) || a.dist - b.dist).slice(0, MAX_ENTITIES);
    const empty = MAX_ENTITIES - rows.length;
    return {
      entities: [...rows.map((r) => r.row), ...Array.from({ length: empty }, () => Array.from({ length: 8 }, () => 0))],
      entity_mask: [...rows.map(() => 1), ...Array.from({ length: empty }, () => 0)],
    };
  }
}

/** Everything around `p` that can hurt it or is worth having. */
export function lookAround(world: World, field: Field, p: Vec2, halfW: number): void {
  for (const e of world.enemies) if (!e.dead) field.add(e.pos, e.vel, HOSTILE, share(e.hp, FULL_HP), soon(enemyWait(e)));
  // The health of a boss lies above 1, which tells it from an enemy; above 2, nothing hurts it until the mark moves.
  for (const b of world.bosses) if (!b.defeated) field.add(b.pos, b.vel, HOSTILE, (isTarget(world, b) ? 1 : 2) + share(b.hp, b.maxHp), soon(bossWait(b)));
  for (const s of world.projectiles) if (!s.dead) field.add(s.pos, s.vel, DEADLY, soon(s.life), s.radius / halfW);
  for (const b of world.beams) {
    if (!b.dead && b.age < b.telegraph + b.active) field.zone(nearestOfBeam(b, p), b, isBeamLive(b));
  }
  for (const h of world.hazards) {
    if (!h.dead && h.age < h.telegraph + h.active) field.zone(nearestOfShape(h.shape, p, halfW * 2), h, isHazardLive(h));
  }
  const size = (c: CollectableState): number => world.config.rules.collectables.kinds[c.kind].radius / halfW;
  for (const c of world.collectables) if (!c.dead) field.add(c.pos, null, LOOTABLE, collectableValue(c.kind), size(c));
  // Flying into an eye of the Cosmic Horror hurts the boss.
  for (const eye of world.eyes) if (!eye.dead) field.add(eye.pos, null, LOOTABLE, EYE, 0);
  for (const r of world.spawners.radar) field.add(r.pos, null, LOOTABLE, ANNOUNCED, -soon(r.timer));
}

/** The Shield as one number: the pool in Survival; else 1 when ready, or what is left of an active one. */
function shieldLeft(world: World): number {
  const pool = world.player.health;
  if (pool !== null) return share(pool.shield, pool.shieldMax);
  const { status, remaining } = world.powers.shield;
  if (status === 'ready') return 1;
  return status === 'active' ? share(remaining, shieldStats(world).duration) : 0;
}

/** The state of the run, 0 to 1 each, in this order. */
export const STATUS = [
  'shieldReady', 'shieldActive', 'ionReady', 'starPower', 'freeze', 'bossSlow',
  'gun', 'beamReady', 'beamFiring', 'beamEnergy',
  'levelDone', 'inPlay', 'boss', 'warped', 'combo', 'lives',
  ...([...FIELD_MISSION_IDS, 'bosses'] as const).map((id) => `mission.${id}` as const),
] as const;
export type StatusKey = (typeof STATUS)[number];

export function statusOf(world: World): number[] {
  const { powers, player, run, config } = world;
  const { arsenal } = run;
  const rules = config.rules;
  const yes = (value: boolean): number => (value ? 1 : 0);
  const values: Partial<Record<StatusKey, number>> = {
    shieldReady: yes(powers.shield.status === 'ready'),
    shieldActive: yes(powers.shield.status === 'active'),
    ionReady: yes(powers.ionPulse.status === 'ready'),
    starPower: share(player.starPower, rules.powerups.starPower.duration),
    freeze: share(world.freeze, rules.powerups.freeze.duration),
    bossSlow: share(world.bossSlow, rules.powerups.freeze.duration),
    gun: yes(arsenal.blaster),
    beamReady: yes(arsenal.alienLaser && arsenal.beam.status === 'ready'),
    beamFiring: yes(arsenal.beam.status === 'firing'),
    beamEnergy: share(arsenal.energy, arsenal.energyCapacity),
    levelDone: levelProgress(world) ?? 0,
    inPlay: yes(inPlay(world)),
    boss: yes(world.bosses.some((b) => !b.defeated)),
    warped: yes(player.warped > 0),
    combo: share(run.combo, LEVELS),
    lives: share(player.lives, rules.player.maxLives),
  };
  if (run.plan.mission !== null) values[`mission.${run.plan.mission.id}`] = 1;
  return STATUS.map((key) => values[key] ?? 0);
}

export function extractWorldObservation(world: World): AgentObservation {
  const halfW = Math.max(1, world.config.rules.arena.width / 2);
  const halfH = Math.max(1, world.config.rules.arena.height / 2);
  const p = world.player;
  const { arsenal } = world.run;
  const { shield } = world.powers;
  const ego = [
    (p.pos.x - halfW) / halfW,
    (p.pos.y - halfH) / halfH,
    p.vel.x / halfW,
    p.vel.y / halfH,
    Math.cos(p.facing),
    Math.sin(p.facing),
    p.health === null ? Math.min(1, p.lives / world.config.rules.player.startLives) : share(p.health.hull, p.health.hullMax),
    shieldLeft(world),
    Math.min(1, arsenal.cooldown),
    shield.status === 'cooldown' ? Math.min(1, shield.remaining) : 0,
    Math.min(1, p.invulnerable),
    share(arsenal.bullets, arsenal.capacity),
    world.run.level / LEVELS,
    (world.tick % EPISODE_TICKS) / EPISODE_TICKS,
    (world.enemies.length + world.bosses.length) / CROWD,
    world.collectables.length / LOOT,
  ];
  const field = new Field(p.pos, halfW, halfH);
  lookAround(world, field, p.pos, halfW);
  return { ego, ...field.nearest(), status: statusOf(world) };
}
