/**
 * Boss framework (spec 12.1): phases, transitions, weighted scheduler,
 * vulnerability windows, enrage and movement.
 */
import type { BossAttackId, BossDef, PhaseDef, WeightedBossAttack } from '../config/schemas.ts';
import type { Rng } from '../core/rng.ts';
import { normalize, scale, sub } from '../core/vec2.ts';
import { spaceMiniBosses } from './boss-spacing.ts';
import { clampToArena } from '../world/arena.ts';
import { endlessScaling } from '../progression/level-planner.ts';
import { allocateId } from '../world/world.ts';
import type { BossState, System, World } from '../world/types.ts';
import { startBossAttack, stepBossAttack, type AttackContext } from './boss-attacks.ts';

const WARP_GAP = 30;
const ARRIVE = 6;

export function bossHp(def: BossDef, mini: boolean, scaleHp: number): number {
  if (!mini) return def.hp;
  return Math.ceil((def.hp * scaleHp) / def.bombDamage) * def.bombDamage;
}

/**
 * How a big boss at `level` compares with the first one (level
 * `bossFirst`, as tuned): it grows tougher and attacks faster by the
 * same curves as regular Endless enemies (`endlessScaling`).
 */
function endlessBossScaling(world: World, level: number): { readonly hp: number; readonly cooldownDivisor: number } {
  const e = world.config.progression.endless;
  const first = endlessScaling(world.config, e.bossFirst);
  const now = endlessScaling(world.config, Math.max(level, e.bossFirst));
  return {
    hp: e.bossHpScale * (now.hpScale / first.hpScale),
    cooldownDivisor: e.bossCooldownDivisor * (first.cooldown / now.cooldown),
  };
}

export function createBoss(world: World, def: BossDef, mini: boolean, slot: number, of: number, skill: BossAttackId | null = null): BossState {
  const { width, height } = world.config.rules.arena;
  const pos = { x: (width * (slot + 1)) / (of + 1), y: height * 0.2 };
  // A boss of LemNet never grows, so it is worth its price in every round.
  const scaling = endlessBossScaling(world, world.run.lemnet === null ? world.run.level : world.config.progression.endless.bossFirst);
  const hp = bossHp(def, mini, scaling.hp);
  const boss: BossState = {
    id: allocateId(world),
    def,
    mini: mini || skill !== null,
    skill,
    cooldownDivisor: mini ? scaling.cooldownDivisor : 1,
    pos: { ...pos },
    prev: { ...pos },
    vel: { x: def.movement.kind === 'patrol' ? def.movement.speed : 0, y: 0 },
    hp,
    maxHp: hp,
    phase: 1,
    critical: false,
    transition: 0,
    cooldown: def.baseCooldown,
    history: [],
    lastAttack: -Infinity,
    ownCooldowns: {},
    vulnerable: 0,
    fightTime: 0,
    wallBoost: 0,
    slow: 0,
    lastWarp: -Infinity,
    lastPulse: -1,
    move: { target: null, rest: 0, anchor: skill === null ? 0 : slot, relocate: 0, fade: 0 },
    running: null,
    defeated: false,
    dead: false,
  };
  for (const phase of def.phases) {
    for (const a of phase.attacks) if (a.ownCooldown !== undefined) boss.ownCooldowns[a.attack] = a.ownCooldown;
  }
  world.bosses.push(boss);
  return boss;
}

function currentPhase(boss: BossState): PhaseDef {
  const [p1, p2, p3] = boss.def.phases;
  return boss.phase === 1 ? p1 : boss.phase === 2 ? p2 : p3;
}

const enraged = (boss: BossState): boolean => boss.fightTime >= boss.def.enrageAfter;

function attackCooldown(world: World, boss: BossState): number {
  const r = world.config.rules.bossRules;
  return (boss.def.baseCooldown * currentPhase(boss).cooldownScale * (enraged(boss) ? r.enrageScale : 1)) / boss.cooldownDivisor;
}

/** Weighted pick that never repeats an attack a third time in a row. */
export function pickAttack(rng: Rng, boss: BossState, attacks: readonly WeightedBossAttack[]): WeightedBossAttack | null {
  const [a, b] = boss.history.slice(-2);
  const banned = a !== undefined && a === b ? a : null;
  const pool = attacks.filter(
    (x) =>
      x.weight > 0 &&
      x.ownCooldown === undefined &&
      x.attack !== banned &&
      !(x.attack === 'realityWarp' && boss.fightTime - boss.lastWarp < WARP_GAP),
  );
  if (pool.length === 0) return null;
  return rng.weighted(pool.map((x) => ({ value: x, weight: x.weight })));
}

function context(world: World, boss: BossState): AttackContext {
  const r = world.config.rules.bossRules;
  const scaleT = currentPhase(boss).telegraphScale;
  return { tele: (s) => Math.max(r.minTelegraph, s * scaleT) };
}

function clearBossThreats(world: World, boss: BossState): void {
  for (const p of world.projectiles) if (p.fromBoss) p.dead = true;
  for (const b of world.beams) if (b.owner === boss.id) b.dead = true;
  for (const h of world.hazards) if (h.owner === boss.id) h.dead = true;
  boss.running = null;
}

function vulnerabilityAfter(boss: BossState, finished: string): number {
  for (const v of boss.def.vulnerability) if ('after' in v && v.after === finished) return v.duration;
  return 0;
}

const vulnerableDuring = (boss: BossState, attack: string): boolean =>
  boss.def.vulnerability.some((v) => 'during' in v && v.during === attack);

function begin(world: World, boss: BossState, entry: WeightedBossAttack): void {
  const ctx = context(world, boss);
  const duration = startBossAttack(world, boss, entry.attack, entry.params, ctx);
  boss.running = { id: entry.attack, entry, duration, timer: 0, step: 0, spin: 0 };
  boss.lastAttack = boss.fightTime;
  boss.history.push(entry.attack);
  if (boss.history.length > 4) boss.history.shift();
  world.events.enqueue('boss:attack', { boss: boss.def.id, attack: entry.attack });
}

/** Living mini bosses beside this one. */
const partnersOf = (world: World, boss: BossState): BossState[] =>
  boss.skill === null ? [] : world.bosses.filter((b) => b !== boss && b.skill !== null && !b.dead);

/** They take turns: at most half of them use their skills at once, and a moment passes between two starts. */
function waitsForPartner(world: World, boss: BossState): boolean {
  const partners = partnersOf(world, boss);
  const busy = partners.filter((b) => b.running !== null).length;
  return busy >= Math.ceil((partners.length + 1) / 2) || partners.some((b) => b.fightTime - b.lastAttack < world.config.miniBosses.attackGap);
}

/** Another of the boss's places, never the one where its partner stands. */
function nextAnchor(world: World, boss: BossState, places: number): number {
  const taken = new Set(partnersOf(world, boss).map((b) => b.move.anchor));
  const free = Array.from({ length: places - 1 }, (_, i) => (boss.move.anchor + 1 + i) % places).filter((place) => !taken.has(place));
  return free.length > 0 ? world.rng.pick(free) : boss.move.anchor;
}

function updateScheduler(world: World, boss: BossState, dt: number): void {
  const run = boss.running;
  if (run !== null) {
    run.timer += dt;
    stepBossAttack(world, boss, run.entry.attack, run.entry.params, run, dt, context(world, boss));
    if (vulnerableDuring(boss, run.id)) boss.vulnerable = Math.max(boss.vulnerable, dt * 2);
    if (run.timer >= run.duration) {
      boss.running = null;
      const window = vulnerabilityAfter(boss, run.id);
      if (window > 0) {
        boss.vulnerable = window;
        world.events.enqueue('boss:vulnerable', { boss: boss.def.id, duration: window });
      }
    }
    return;
  }
  const phase = currentPhase(boss);
  for (const entry of phase.attacks) {
    if (entry.ownCooldown === undefined) continue;
    const left = (boss.ownCooldowns[entry.attack] ?? entry.ownCooldown) - dt;
    boss.ownCooldowns[entry.attack] = left;
    if (left <= 0) {
      boss.ownCooldowns[entry.attack] = entry.ownCooldown / boss.cooldownDivisor;
      begin(world, boss, entry);
      return;
    }
  }
  boss.cooldown -= dt;
  if (boss.cooldown > 0 || waitsForPartner(world, boss)) return;
  const entry = pickAttack(world.rng, boss, phase.attacks);
  boss.cooldown = attackCooldown(world, boss);
  if (entry !== null) begin(world, boss, entry);
}

function checkPhase(world: World, boss: BossState): void {
  if (boss.skill !== null) return;
  const r = world.config.rules.bossRules;
  const ratio = boss.hp / boss.maxHp;
  if (!boss.critical && ratio <= r.critical) {
    boss.critical = true;
    world.events.enqueue('boss:critical', { boss: boss.def.id });
  }
  const next = ratio <= r.phase3 ? 3 : ratio <= r.phase2 ? 2 : 1;
  if (next <= boss.phase) return;
  boss.phase = next;
  boss.transition = r.transition;
  boss.cooldown = attackCooldown(world, boss);
  clearBossThreats(world, boss);
  world.events.enqueue('boss:phase', { boss: boss.def.id, phase: next });
}

function move(world: World, boss: BossState, dt: number): void {
  const def = boss.def.movement;
  const { width, height } = world.config.rules.arena;
  const r = world.config.rules.bossRules;
  const half = boss.def.size / 2;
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
      const dir = boss.vel.x >= 0 ? 1 : -1;
      boss.vel = { x: dir * def.speed * boost, y: (y - boss.pos.y) * 2 };
      break;
    }
    case 'dash': {
      if (boss.move.rest > 0) {
        boss.move.rest -= dt;
        boss.vel = { x: 0, y: 0 };
        break;
      }
      boss.move.target ??= {
        x: world.rng.range(half + 40, width - half - 40),
        y: world.rng.range(height * def.band[0] + half, height * def.band[1]),
      };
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
        boss.move.anchor = nextAnchor(world, boss, def.anchors.length);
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
          boss.move.anchor = nextAnchor(world, boss, def.anchors.length);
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

function updateBoss(world: World, boss: BossState, dt: number): void {
  boss.prev = { ...boss.pos };
  const slow = world.bossSlow > 0 ? world.config.rules.powerups.freeze.bossSlow : 1;
  const sdt = dt * slow;
  boss.fightTime += dt;
  boss.vulnerable = Math.max(0, boss.vulnerable - dt);
  boss.wallBoost = Math.max(0, boss.wallBoost - dt);
  if (boss.hp <= 0) {
    boss.dead = true;
    clearBossThreats(world, boss);
    for (const eye of world.eyes) if (eye.boss === boss.id) eye.dead = true;
    return;
  }
  checkPhase(world, boss);
  if (boss.transition > 0) {
    boss.transition = Math.max(0, boss.transition - dt);
    return;
  }
  move(world, boss, sdt);
  updateScheduler(world, boss, sdt);
}

export const bossSystem: System = {
  id: 'bosses',
  update(world, dt) {
    const eyeSlow = world.bossSlow > 0 ? world.config.rules.powerups.freeze.bossSlow : 1;
    for (const eye of world.eyes) {
      eye.life -= dt * eyeSlow;
      if (eye.life <= 0) eye.dead = true;
    }
    if (world.flow.phase !== 'bossFight') return;
    for (const boss of world.bosses) if (!boss.dead) updateBoss(world, boss, dt);
    spaceMiniBosses(world, dt);
  },
};
