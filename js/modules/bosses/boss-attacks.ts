/**
 * Boss attack strategies (spec 12.2 to 12.6). `start` spawns what fires at
 * once and returns how long the attack runs; `step` handles timed parts.
 * The registry is checked for completeness by `satisfies`.
 */
import type { BossAttackId, BossAttackParams } from '../config/schemas.ts';
import { DEG } from '../core/math.ts';
import { spawnBeam, spawnHazard, spawnProjectile } from '../combat/spawn.ts';
import { spawnEnemyOfType } from '../enemies/director.ts';
import { enemyByIndex } from '../config/game-config.ts';
import { allocateId } from '../world/world.ts';
import type { BossAttackRun, BossState, World } from '../world/types.ts';

export interface AttackContext {
  /** Applies the phase telegraph scale and the 0.4 s floor. */
  tele(seconds: number): number;
}

export interface BossAttackStrategy<K extends BossAttackId> {
  start(world: World, boss: BossState, params: BossAttackParams<K>, ctx: AttackContext): number;
  step?(world: World, boss: BossState, params: BossAttackParams<K>, run: BossAttackRun, dt: number, ctx: AttackContext): void;
}

type Registry = { [K in BossAttackId]: BossAttackStrategy<K> };

const SPREAD_GLOW = 0.8;
const BARRAGE_TELEGRAPH = 0.5;
const SWEEP_THICKNESS = 24;
const ACID_WAVE_GAP = 1.0;
const IMPACT = 0.3;
const RAY_WIDTH = 14;
const LASER_WIDTH = 10;

const aimAtPlayer = (world: World, boss: BossState): number =>
  Math.atan2(world.player.pos.y - boss.pos.y, world.player.pos.x - boss.pos.x);

function ring(world: World, boss: BossState, kind: 'meteor' | 'skull', count: number, speed: number, offset = 0): void {
  for (let i = 0; i < count; i++) {
    spawnProjectile(world, {
      kind,
      pos: boss.pos,
      angle: offset + (i / count) * Math.PI * 2,
      speed,
      fromBoss: true,
    });
  }
}

export const bossAttacks = {
  meteorSpread: {
    start: (_w, _b, _p, ctx) => ctx.tele(SPREAD_GLOW),
    step(world, boss, p, run, _dt, ctx) {
      if (run.step === 0 && run.timer >= ctx.tele(SPREAD_GLOW)) {
        run.step = 1;
        ring(world, boss, 'meteor', p.count, p.speed, world.rng.range(0, Math.PI));
      }
    },
  },
  orbitalStrike: {
    start(world, boss, p, ctx) {
      const telegraph = ctx.tele(p.track + p.lock);
      spawnHazard(world, {
        kind: 'orbital',
        owner: boss.id,
        shape: { type: 'rect', x: world.player.pos.x - p.width / 2, y: 0, w: p.width, h: world.config.rules.arena.height },
        telegraph,
        active: p.active,
        track: telegraph - p.lock,
      });
      return telegraph + p.active;
    },
  },
  bigMeteor: {
    start(world, boss, p) {
      spawnProjectile(world, {
        kind: 'bigMeteor',
        pos: boss.pos,
        angle: aimAtPlayer(world, boss),
        speed: p.speed,
        fromBoss: true,
        life: p.splitAfter + 1,
        split: { after: p.splitAfter, count: p.splitCount, speed: p.splitSpeed },
      });
      return 0.5;
    },
  },
  skullBarrage: {
    start: (_w, _b, _p, ctx) => ctx.tele(BARRAGE_TELEGRAPH),
    step(world, boss, p, run, _dt, ctx) {
      if (run.step === 0 && run.timer >= ctx.tele(BARRAGE_TELEGRAPH)) {
        run.step = 1;
        ring(world, boss, 'skull', p.count, p.speed, aimAtPlayer(world, boss));
      }
    },
  },
  reaperSweep: {
    start(world, boss, p, ctx) {
      const width = world.config.rules.arena.width;
      const margin = world.config.rules.arena.spawnWallMargin;
      const telegraph = ctx.tele(p.gapTelegraph);
      const active = (world.config.rules.arena.height + SWEEP_THICKNESS * 2) / p.speed;
      spawnHazard(world, {
        kind: 'sweep',
        owner: boss.id,
        shape: {
          type: 'band',
          y: -SWEEP_THICKNESS,
          h: SWEEP_THICKNESS,
          gapX: world.rng.range(margin, width - margin - p.gap),
          gapW: p.gap,
        },
        telegraph,
        active,
        speed: p.speed,
      });
      return telegraph + active;
    },
  },
  deathSpiral: {
    start: (_w, _b, p) => p.duration,
    step(world, boss, p, run, dt) {
      run.spin += p.rotateDeg * DEG * dt;
      const due = Math.floor(run.timer * p.rate);
      while (run.step < due) {
        run.step += 1;
        for (let arm = 0; arm < p.arms; arm++) {
          spawnProjectile(world, {
            kind: 'skull',
            pos: boss.pos,
            angle: run.spin + (arm / p.arms) * Math.PI * 2,
            speed: p.speed,
            fromBoss: true,
          });
        }
      }
    },
  },
  rotatingLasers: {
    start(world, boss, p, ctx) {
      const telegraph = ctx.tele(p.telegraph);
      const offset = world.rng.range(0, Math.PI);
      const dir = world.rng.chance(0.5) ? 1 : -1;
      for (let i = 0; i < p.arms; i++) {
        spawnBeam(world, {
          kind: 'rotLaser',
          owner: boss.id,
          ownerIsBoss: true,
          origin: boss.pos,
          angle: offset + (i / p.arms) * Math.PI * 2,
          length: p.length,
          width: LASER_WIDTH,
          hitWidth: LASER_WIDTH,
          telegraph,
          active: p.duration,
          spin: dir * p.rotateDeg * DEG,
        });
      }
      return telegraph + p.duration;
    },
  },
  missileBarrage: {
    start(world, boss, p) {
      const base = aimAtPlayer(world, boss);
      for (let i = 0; i < p.count; i++) {
        spawnProjectile(world, {
          kind: 'missile',
          pos: boss.pos,
          angle: base + (i - (p.count - 1) / 2) * 0.6,
          speed: p.speed,
          fromBoss: true,
          life: p.life,
          turnRate: p.turnDeg * DEG,
        });
      }
      return 0.6;
    },
  },
  laserGrid: {
    start(world, boss, p, ctx) {
      const { width, height } = world.config.rules.arena;
      const sections = p.lanes + 1;
      const section = width / sections;
      const gapSection = world.rng.int(0, sections - 1);
      const telegraph = ctx.tele(p.telegraph);
      let placed = 0;
      for (let s = 0; s < sections && placed < p.lanes; s++) {
        if (s === gapSection) continue;
        placed += 1;
        const w = Math.min(p.laneWidth, section - p.gap / 2);
        spawnHazard(world, {
          kind: 'laserLane',
          owner: boss.id,
          shape: { type: 'rect', x: s * section + (section - w) / 2, y: 0, w, h: height },
          telegraph,
          active: p.active,
        });
      }
      return telegraph + p.active;
    },
  },
  summon: {
    start(world, _boss, p) {
      const alive = world.enemies.filter((e) => e.summoned && !e.dead).length;
      const room = Math.max(0, world.config.rules.bossRules.minionCap - alive);
      for (let i = 0; i < Math.min(room, p.count); i++) {
        spawnEnemyOfType(world, enemyByIndex(world.config, world.rng.int(p.typeMin, p.typeMax)).id, true);
      }
      return 0.8;
    },
  },
  toxicClouds: {
    start(world, boss, p, ctx) {
      const telegraph = ctx.tele(p.telegraph);
      const m = world.config.rules.arena.spawnWallMargin;
      for (let i = 0; i < p.count; i++) {
        const near = i === 0;
        const x = near ? world.player.pos.x : world.rng.range(m, world.config.rules.arena.width - m);
        const y = near ? world.player.pos.y : world.rng.range(m, world.config.rules.arena.height - m);
        spawnHazard(world, {
          kind: 'toxicCloud',
          owner: boss.id,
          shape: { type: 'circle', x, y, r: p.radius },
          telegraph,
          active: p.linger,
        });
      }
      return telegraph;
    },
  },
  acidRain: {
    start: (_w, _b, p, ctx) => p.waves * ACID_WAVE_GAP + ctx.tele(p.telegraph) + IMPACT,
    step(world, boss, p, run, _dt, ctx) {
      const due = Math.min(p.waves, Math.floor(run.timer / ACID_WAVE_GAP) + 1);
      const perWave = Math.ceil(p.drops / p.waves);
      const m = world.config.rules.arena.spawnWallMargin;
      while (run.step < due) {
        run.step += 1;
        for (let i = 0; i < perWave; i++) {
          spawnHazard(world, {
            kind: 'acidDrop',
            owner: boss.id,
            shape: {
              type: 'circle',
              x: world.rng.range(m, world.config.rules.arena.width - m),
              y: world.rng.range(m, world.config.rules.arena.height - m),
              r: p.radius,
            },
            telegraph: ctx.tele(p.telegraph),
            active: IMPACT,
          });
        }
      }
    },
  },
  tentacleWhip: {
    start(world, boss, p, ctx) {
      const { width, height } = world.config.rules.arena;
      const edges = [
        { x: 0, y: 0, w: p.width, h: height },
        { x: width - p.width, y: 0, w: p.width, h: height },
        { x: 0, y: 0, w: width, h: p.width },
        { x: 0, y: height - p.width, w: width, h: p.width },
      ];
      const start = world.rng.int(0, edges.length - 1);
      const telegraph = ctx.tele(p.telegraph);
      for (let i = 0; i < Math.min(p.lanes, edges.length); i++) {
        const e = edges[(start + i) % edges.length];
        if (e === undefined) continue;
        spawnHazard(world, { kind: 'tentacle', owner: boss.id, shape: { type: 'rect', ...e }, telegraph, active: p.active });
      }
      return telegraph + p.active;
    },
  },
  cosmicRay: {
    start(world, boss, p, ctx) {
      const telegraph = ctx.tele(p.telegraph);
      spawnBeam(world, {
        kind: 'cosmicRay',
        owner: boss.id,
        ownerIsBoss: true,
        origin: boss.pos,
        angle: aimAtPlayer(world, boss),
        length: p.length,
        width: RAY_WIDTH,
        hitWidth: RAY_WIDTH,
        telegraph,
        active: p.duration,
        trackRate: p.trackDeg * DEG,
      });
      return telegraph + p.duration;
    },
  },
  voidBlast: {
    start(world, boss, p, ctx) {
      const telegraph = ctx.tele(p.charge);
      spawnHazard(world, {
        kind: 'voidBlast',
        owner: boss.id,
        shape: { type: 'circle', x: boss.pos.x, y: boss.pos.y, r: p.radius },
        telegraph,
        active: IMPACT,
      });
      return telegraph + IMPACT;
    },
  },
  blackHole: {
    start(world, boss, p, ctx) {
      const { width, height } = world.config.rules.arena;
      const telegraph = ctx.tele(0.6);
      spawnHazard(world, {
        kind: 'blackHole',
        owner: boss.id,
        shape: { type: 'circle', x: width / 2, y: height * 0.55, r: p.radius },
        telegraph,
        active: p.duration,
        pull: p.pull,
      });
      for (let i = 0; i < p.eyes; i++) {
        const angle = (i / p.eyes) * Math.PI * 2 + Math.PI / 2;
        const dist = boss.def.size * 0.9;
        world.eyes.push({
          id: allocateId(world),
          boss: boss.id,
          pos: {
            x: Math.max(40, Math.min(width - 40, boss.pos.x + Math.cos(angle) * dist)),
            y: Math.max(40, Math.min(height - 40, boss.pos.y + Math.sin(angle) * dist)),
          },
          life: p.duration,
          dead: false,
        });
      }
      return telegraph + p.duration;
    },
  },
  realityWarp: {
    start(world, boss, p) {
      boss.lastWarp = boss.fightTime;
      world.events.enqueue('warp:countdown', { seconds: p.countdown });
      return p.countdown + p.duration;
    },
    step(world, _boss, p, run) {
      if (run.step === 0 && run.timer >= p.countdown) {
        run.step = 1;
        world.player.warped = p.duration;
      }
    },
  },
} satisfies Registry;

const registry: Registry = bossAttacks;

/** Dispatch through the registry while keeping the param type tied to the id. */
export function startBossAttack<K extends BossAttackId>(
  world: World,
  boss: BossState,
  id: K,
  params: BossAttackParams<K>,
  ctx: AttackContext,
): number {
  const strategy: BossAttackStrategy<K> = registry[id];
  return strategy.start(world, boss, params, ctx);
}

export function stepBossAttack<K extends BossAttackId>(
  world: World,
  boss: BossState,
  id: K,
  params: BossAttackParams<K>,
  run: BossAttackRun,
  dt: number,
  ctx: AttackContext,
): void {
  const strategy: BossAttackStrategy<K> = registry[id];
  strategy.step?.(world, boss, params, run, dt, ctx);
}
