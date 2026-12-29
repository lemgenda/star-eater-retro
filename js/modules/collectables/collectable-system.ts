/** Collectable spawners and lifetimes (spec 7.1 and 7.2). */
import { updateGifts } from '../progression/head-start.ts';
import type { CollectableKind } from '../config/schemas.ts';
import type { Vec2 } from '../core/vec2.ts';
import { isHazardLive } from '../combat/spawn.ts';
import { safePoint, type Keepout } from '../world/arena.ts';
import { newSpawners } from '../world/world.ts';
import type { System, World } from '../world/types.ts';
import { collect, countOf, judgePickup, spawnCollectable } from './collectable-effects.ts';
import { updatePurpleWaves } from './purple-wave.ts';
import { updateSpawnTable } from './spawn-table.ts';
import { updateBlasterUnlock } from '../weapons/blaster-unlock.ts';

const goldCooldown = (world: World): number => {
  const g = world.config.rules.collectables.gold;
  return Math.max(g.min, g.base - g.perLevel * world.run.level);
};

/** Reset spawner state at level start. */
export function resetSpawners(world: World): void {
  world.spawners = newSpawners();
  const c = world.config.rules.collectables;
  world.spawners.goldTimer = c.gold.firstDelay;
  world.spawners.bombTimer = c.boss.bombEvery;
  world.spawners.bossGreenTimer = c.boss.greenEvery;
  world.spawners.bossBlueTimer = c.boss.blueEvery;
}

function normalKeepouts(world: World, radius: number): Keepout[] {
  return [{ pos: world.player.pos, radius }];
}

function spawnAtSafePoint(world: World, kind: Parameters<typeof spawnCollectable>[1], life?: number): void {
  const pos = safePoint(world.config.rules, world.rng, normalKeepouts(world, world.config.rules.spawnSafety.goldStar));
  spawnCollectable(world, kind, pos, life === undefined ? {} : { life });
}

/**
 * Purple Star combo reward; called whenever progress or combo changes. A
 * reward earned on the pickup that reaches the level goal would be swept
 * away by the clear, so it waits for the next normal level instead.
 */
export function checkComboReward(world: World): void {
  const c = world.config.rules.collectables.purple;
  const run = world.run;
  if (run.plan.kind !== 'normal' || world.flow.phase !== 'active') return;
  if (
    run.level >= c.fromLevel &&
    run.combo >= c.combo &&
    run.purpleThisLevel < c.maxPerLevel &&
    countOf(world, 'purpleStar') === 0 &&
    run.combo % c.combo === 0
  ) {
    run.purpleThisLevel += 1;
    if (run.progress >= world.config.rules.levelFlow.goal) run.purpleDue += 1;
    else spawnAtSafePoint(world, 'purpleStar');
  }
}

/** Kinds a clear removes: they only matter on the level they appear on. */
const LEVEL_BOUND: ReadonlySet<CollectableKind> = new Set(['goldStar', 'azureBomb']);

/**
 * At a level, sector or boss clear, pickups still on the field are not
 * lost: a Purple Star waits for the next normal level and every other
 * pickup except Gold Stars and Azure Bombs is collected.
 */
export function sweepCollectables(world: World): void {
  const combo = world.run.combo;
  for (const item of world.collectables) {
    if (item.dead || LEVEL_BOUND.has(item.kind)) continue;
    if (item.kind === 'purpleStar') {
      item.dead = true;
      world.run.purpleDue += 1;
    } else {
      collect(world, item, true);
    }
  }
  // Only a combo the sweep itself moved can earn a new reward.
  if (world.run.combo !== combo) checkComboReward(world);
}

function insideLiveHazard(world: World, pos: Vec2): boolean {
  return world.hazards.some((h) => {
    if (!isHazardLive(h) && h.age < h.telegraph * 0.5) return false;
    const sh = h.shape;
    switch (sh.type) {
      case 'circle':
        return Math.hypot(pos.x - sh.x, pos.y - sh.y) < sh.r + 20;
      case 'rect':
        return pos.x > sh.x - 20 && pos.x < sh.x + sh.w + 20 && pos.y > sh.y - 20 && pos.y < sh.y + sh.h + 20;
      case 'band':
        return Math.abs(pos.y - sh.y) < sh.h;
    }
  });
}

function chooseBombBatch(world: World): Vec2[] {
  const rules = world.config.rules;
  const keepouts: Keepout[] = [{ pos: world.player.pos, radius: rules.spawnSafety.bomb }];
  for (const boss of world.bosses) {
    if (!boss.dead) keepouts.push({ pos: boss.pos, radius: rules.spawnSafety.bombFromBoss + boss.def.size / 2 });
  }
  const batch: Vec2[] = [];
  for (let i = 0; i < rules.collectables.boss.bombCount; i++) {
    let pos = safePoint(rules, world.rng, [...keepouts, ...batch.map((b) => ({ pos: b, radius: 60 }))]);
    for (let t = 0; t < 8 && insideLiveHazard(world, pos); t++) {
      pos = safePoint(rules, world.rng, keepouts);
    }
    batch.push(pos);
  }
  return batch;
}

const radarWarning = (world: World): number => {
  const r = world.config.rules.powerups.radar;
  return world.run.unlocks.has('extendedPower') ? r.extended.warning : r.base.warning;
};

function updateBossSpawns(world: World, dt: number): void {
  const c = world.config.rules.collectables.boss;
  const s = world.spawners;
  const radar = world.run.unlocks.has('radar');
  s.bombTimer -= dt;
  const lead = Math.min(radarWarning(world), c.bombEvery);
  if (s.bombBatch.length === 0 && (s.bombTimer <= lead || !radar)) {
    s.bombBatch = chooseBombBatch(world);
    if (radar) {
      s.radar = s.bombBatch.map((pos) => ({ pos, timer: Math.max(0, s.bombTimer) }));
      world.events.enqueue('radar:ping', { positions: s.bombBatch, lead: Math.max(0, s.bombTimer) });
    }
  }
  if (s.bombTimer <= 0) {
    s.bombTimer += c.bombEvery;
    const room = world.config.rules.collectables.kinds.azureBomb.max - countOf(world, 'azureBomb');
    for (const pos of s.bombBatch.slice(0, Math.max(0, room))) {
      spawnCollectable(world, 'azureBomb', pos, { fadeIn: c.bombFadeIn });
    }
    s.bombBatch = [];
    s.radar = [];
  }
  for (const w of s.radar) w.timer = Math.max(0, w.timer - dt);
  s.bossGreenTimer -= dt;
  if (s.bossGreenTimer <= 0) {
    s.bossGreenTimer += c.greenEvery;
    if (countOf(world, 'greenStar') === 0) spawnAtSafePoint(world, 'greenStar', c.greenLife);
  }
  const phase = Math.max(1, ...world.bosses.filter((b) => !b.dead).map((b) => b.phase));
  if (phase >= c.blueFromPhase) {
    s.bossBlueTimer -= dt;
    if (s.bossBlueTimer <= 0) {
      s.bossBlueTimer += c.blueEvery;
      if (countOf(world, 'blueStar') === 0) spawnAtSafePoint(world, 'blueStar', c.blueLife);
    }
  }
}

function updateGold(world: World, dt: number): void {
  const s = world.spawners;
  const rules = world.config.rules;
  // Endless levels clear by mission; Gold Stars are not used (design 5.4).
  if (world.run.mode === 'endless' || world.run.progress >= rules.levelFlow.goal) return;
  s.goldTimer -= dt;
  if (s.goldTimer > 0) return;
  if (countOf(world, 'goldStar') >= rules.collectables.kinds.goldStar.max) return;
  s.goldTimer = goldCooldown(world);
  spawnAtSafePoint(world, 'goldStar');
}

export const collectableSystem: System = {
  id: 'collectables',
  update(world, dt) {
    for (const item of world.collectables) {
      if (item.dead) continue;
      item.age += dt;
      item.fadeIn = Math.max(0, item.fadeIn - dt);
      item.life -= dt;
      if (item.life <= 0) {
        item.dead = true;
        judgePickup(world, item.kind, 'missed');
        world.events.enqueue('collectable:expired', { kind: item.kind });
      }
    }
    updatePurpleWaves(world, dt);
    if (world.flow.phase === 'active') {
      updateGold(world, dt);
      if (world.run.plan.kind === 'normal') updateSpawnTable(world, dt, (kind) => {
          spawnAtSafePoint(world, kind);
        });
      updateGifts(world, dt, (kind) => {
        spawnAtSafePoint(world, kind);
      });
      updateBlasterUnlock(world, dt, () => {
        spawnAtSafePoint(world, 'starBlaster');
      });
    }
    if (world.flow.phase === 'bossFight') updateBossSpawns(world, dt);
    placeStreakPurple(world);
  },
};

/** A due Purple Star: an Endless no-damage streak (design 9) or one carried over a clear. */
function placeStreakPurple(world: World): void {
  const run = world.run;
  if (run.purpleDue <= 0 || world.flow.phase !== 'active' || countOf(world, 'purpleStar') > 0) return;
  run.purpleDue -= 1;
  spawnAtSafePoint(world, 'purpleStar');
}
