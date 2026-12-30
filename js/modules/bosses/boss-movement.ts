/** How a boss flies (spec 12.1): each kind of movement keeps its speed, its band and its anchors. */
import { distance, normalize, scale, sub, type Vec2 } from '../core/vec2.ts';
import { clampToArena } from '../world/arena.ts';
import type { BossState, World } from '../world/types.ts';

const ARRIVE = 6;

const between = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));

/** Where the next dash ends: anywhere in its band, or as near to its order as the band allows. */
function dashTarget(world: World, boss: BossState, band: readonly [number, number]): Vec2 {
  const { width, height } = world.config.rules.arena;
  const half = boss.def.size / 2;
  const x = [half + 40, width - half - 40] as const;
  const y = [height * band[0] + half, height * band[1]] as const;
  const goal = boss.order?.goal ?? null;
  return goal === null ? { x: world.rng.range(...x), y: world.rng.range(...y) } : { x: between(goal.x, ...x), y: between(goal.y, ...y) };
}

/** Living mini bosses beside this one. */
export const partnersOf = (world: World, boss: BossState): BossState[] =>
  boss.skill === null ? [] : world.bosses.filter((b) => b !== boss && b.skill !== null && !b.dead);

/** Another of the boss's places, never the one where its partner stands. */
function nextAnchor(world: World, boss: BossState, places: number): number {
  const taken = new Set(partnersOf(world, boss).map((b) => b.move.anchor));
  const free = Array.from({ length: places - 1 }, (_, i) => (boss.move.anchor + 1 + i) % places).filter((place) => !taken.has(place));
  return free.length > 0 ? world.rng.pick(free) : boss.move.anchor;
}

/** The place nearest to its order, or any other one. */
function chooseAnchor(world: World, boss: BossState, anchors: readonly (readonly [number, number])[]): number {
  const goal = boss.order?.goal ?? null;
  const { width, height } = world.config.rules.arena;
  const taken = new Set(partnersOf(world, boss).map((b) => b.move.anchor));
  const free = anchors.map(([x, y], place) => ({ place, pos: { x: x * width, y: y * height } })).filter(({ place }) => !taken.has(place) && place !== boss.move.anchor);
  if (goal === null || free.length === 0) return nextAnchor(world, boss, anchors.length);
  return free.reduce((a, b) => (distance(b.pos, goal) < distance(a.pos, goal) ? b : a)).place;
}

/** One step of its flight. An order of the Admiral of LemNet chooses among the places its own flight allows. */
export function moveBoss(world: World, boss: BossState, dt: number): void {
  const def = boss.def.movement;
  const { width, height } = world.config.rules.arena;
  const r = world.config.rules.bossRules;
  const half = boss.def.size / 2;
  const goal = boss.order?.goal ?? null;
  const boost = boss.wallBoost > 0 ? r.wallBoost : 1;
  const towards = (x: number, y: number, speed: number): boolean => {
    const d = sub({ x, y }, boss.pos);
    const dist = Math.hypot(d.x, d.y);
    if (dist <= ARRIVE) {
      boss.vel = { x: 0, y: 0 };
      return true;
    }
    boss.vel = scale(normalize(d), Math.min(speed, dist / dt));
    return false;
  };
  switch (def.kind) {
    case 'patrol': {
      const y = height * ((def.band[0] + def.band[1]) / 2);
      const dir = (goal === null || Math.abs(goal.x - boss.pos.x) < half ? boss.vel.x : goal.x - boss.pos.x) >= 0 ? 1 : -1;
      boss.vel = { x: dir * def.speed * boost, y: (y - boss.pos.y) * 2 };
      break;
    }
    case 'dash': {
      if (boss.move.rest > 0) {
        boss.move.rest -= dt;
        boss.vel = { x: 0, y: 0 };
        break;
      }
      boss.move.target ??= dashTarget(world, boss, def.band);
      if (towards(boss.move.target.x, boss.move.target.y, def.speed * boost)) {
        boss.move.target = null;
        boss.move.rest = def.rest;
      }
      break;
    }
    case 'anchors': {
      if (boss.running?.id === 'rotatingLasers') {
        boss.vel = { x: 0, y: 0 };
        break;
      }
      boss.move.relocate -= dt;
      if (boss.move.relocate <= 0) {
        boss.move.relocate = world.rng.range(def.relocate[0], def.relocate[1]);
        boss.move.anchor = chooseAnchor(world, boss, def.anchors);
      }
      const a = def.anchors[boss.move.anchor] ?? def.anchors[0] ?? [0.5, 0.25];
      towards(a[0] * width, a[1] * height, def.speed * boost);
      break;
    }
    case 'pursue': {
      const d = sub(world.player.pos, boss.pos);
      const dist = Math.hypot(d.x, d.y);
      const dir = normalize(d);
      const sign = dist < def.keepDistance ? -1 : dist > def.keepDistance + 40 ? 1 : 0;
      boss.vel = scale(dir, sign * def.speed * boost);
      break;
    }
    case 'teleport': {
      boss.vel = { x: 0, y: 0 };
      if (boss.move.fade > 0) {
        boss.move.fade -= dt;
        if (boss.move.fade <= 0) {
          boss.move.anchor = chooseAnchor(world, boss, def.anchors);
          const a = def.anchors[boss.move.anchor] ?? [0.5, 0.2];
          boss.pos = { x: a[0] * width, y: a[1] * height };
          boss.prev = { ...boss.pos };
          boss.move.relocate = def.interval;
        }
        break;
      }
      boss.move.relocate -= dt;
      if (boss.move.relocate <= 0 && boss.running === null) boss.move.fade = def.fade;
      break;
    }
  }
  const next = { x: boss.pos.x + boss.vel.x * dt, y: boss.pos.y + boss.vel.y * dt };
  const clamped = clampToArena(world.config.rules, next, half);
  if (clamped.hitX || clamped.hitY) {
    boss.wallBoost = r.wallBoostTime;
    if (def.kind === 'patrol' && clamped.hitX) boss.vel = { x: -boss.vel.x, y: boss.vel.y };
    if (def.kind === 'dash') boss.move.target = null;
  }
  boss.pos = clamped.pos;
}
