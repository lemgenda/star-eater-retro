/** Collectable spawners and lifetimes (spec 7.1 and 7.2). */
import { distance, type Vec2 } from '../core/vec2.ts';
import { isHazardLive } from '../combat/spawn.ts';
import { safePoint, type Keepout } from '../world/arena.ts';
import { newSpawners } from '../world/world.ts';
import type { System, World } from '../world/types.ts';
import { countOf, spawnCollectable } from './collectable-effects.ts';

export const goldCooldown = (world: World): number => {
  const g = world.config.rules.collectables.gold;
  return Math.max(g.min, g.base - g.perLevel * world.run.level);
};

export const isBlueLevel = (world: World, level: number): boolean => {
  const b = world.config.rules.collectables.blue;
  return level >= b.firstLevel && (level - b.firstLevel) % b.every === 0;
};

export const isRedLevel = (world: World, level: number): boolean => {
  const r = world.config.rules.collectables.red;
  return level >= r.firstLevel && (level - r.firstLevel) % r.every === 0;
};

/** Reset spawner state at level start. */
export function resetSpawners(world: World): void {
  world.spawners = newSpawners();
  const c = world.config.rules.collectables;
  const level = world.run.level;
  world.spawners.goldTimer = c.gold.firstDelay;
  world.spawners.bombTimer = c.boss.bombEvery;
  world.spawners.bossGreenTimer = c.boss.greenEvery;
  world.spawners.bossBlueTimer = c.boss.blueEvery;
  world.spawners.blueRoll =
    !isBlueLevel(world, level) && level >= c.blue.randomFrom && world.rng.chance(c.blue.randomChance);
}

function normalKeepouts(world: World, radius: number): Keepout[] {
  return [{ pos: world.player.pos, radius }];
}

function spawnAtSafePoint(world: World, kind: Parameters<typeof spawnCollectable>[1], life?: number): void {
  const pos = safePoint(world.config.rules, world.rng, normalKeepouts(world, world.config.rules.spawnSafety.goldStar));
  spawnCollectable(world, kind, pos, life === undefined ? {} : { life });
}

/** Progress-driven specials; called whenever progress or combo changes. */
export function checkSpecials(world: World): void {
  const c = world.config.rules.collectables;
  const s = world.spawners;
  const run = world.run;
  if (run.plan.kind !== 'normal' || world.flow.phase !== 'active') return;
  if (run.level >= c.green.fromLevel) {
    if (!s.greenFirst && run.progress >= c.green.firstAt) {
      s.greenFirst = true;
      spawnAtSafePoint(world, 'greenStar');
    }
    if (!s.greenSecond && run.progress >= c.green.secondAt) {
      s.greenSecond = true;
      if (world.rng.chance(c.green.secondChance)) spawnAtSafePoint(world, 'greenStar');
    }
  }
  if (!s.blueDone && run.progress >= c.blue.at && (isBlueLevel(world, run.level) || s.blueRoll)) {
    s.blueDone = true;
    spawnAtSafePoint(world, 'blueStar');
  }
  if (!s.redDone && run.progress >= c.red.at && isRedLevel(world, run.level)) {
    s.redDone = true;
    spawnAtSafePoint(world, 'redRocket');
  }
  if (
    run.level >= c.purple.fromLevel &&
    run.combo >= c.purple.combo &&
    run.purpleThisLevel < c.purple.maxPerLevel &&
    countOf(world, 'purpleStar') === 0 &&
    run.combo % c.purple.combo === 0
  ) {
    run.purpleThisLevel += 1;
    spawnAtSafePoint(world, 'purpleStar');
  }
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

export const radarWarning = (world: World): number => {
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
  if (world.run.progress >= rules.levelFlow.goal) return;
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
        world.events.enqueue('collectable:expired', { kind: item.kind });
      }
    }
    if (world.flow.phase === 'active') updateGold(world, dt);
    if (world.flow.phase === 'bossFight') updateBossSpawns(world, dt);
  },
};

export const nearestDistance = (a: Vec2, points: readonly Vec2[]): number =>
  points.reduce((best, p) => Math.min(best, distance(a, p)), Infinity);
