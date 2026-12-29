/** Director (spec 9.3 and 9.5): attack tokens, angle slots, spawns. */
import { enemyDef } from '../config/game-config.ts';
import type { EnemyTypeId } from '../config/schemas.ts';
import { safePoint } from '../world/arena.ts';
import type { EnemyState, System, World } from '../world/types.ts';
import { createEnemy } from './enemy-factory.ts';
import { cardWait } from '../lemnet/cards.ts';
import { slotAngle, usesSlot } from './movement.ts';

export function acquireToken(world: World, enemy: EnemyState): boolean {
  const d = world.director;
  if (d.tokensInUse >= d.maxTokens) return false;
  d.tokensInUse += 1;
  enemy.attack.hasToken = true;
  return true;
}

/** Schedule the token release (spec: 0.3 s after Active ends). */
export function releaseToken(world: World, enemy: EnemyState): void {
  if (!enemy.attack.hasToken) return;
  enemy.attack.hasToken = false;
  world.director.releases.push({ enemy: enemy.id, timer: world.config.rules.director.tokenRelease });
}

/** Immediately free everything an enemy holds (death, level clear). */
export function freeEnemyResources(world: World, enemy: EnemyState): void {
  if (enemy.attack.hasToken) {
    enemy.attack.hasToken = false;
    world.director.tokensInUse = Math.max(0, world.director.tokensInUse - 1);
  }
  if (enemy.brain.slot !== null) {
    world.director.slots[enemy.brain.slot] = null;
    enemy.brain.slot = null;
  }
  if (enemy.attack.beamId !== null) {
    const beam = world.beams.find((b) => b.id === enemy.attack.beamId);
    if (beam !== undefined) beam.dead = true;
    enemy.attack.beamId = null;
  }
}

function assignSlot(world: World, enemy: EnemyState): void {
  const slots = world.director.slots;
  const angle = Math.atan2(enemy.pos.y - world.player.pos.y, enemy.pos.x - world.player.pos.x);
  let best = -1;
  let bestDiff = Infinity;
  slots.forEach((owner, i) => {
    if (owner !== null) return;
    const diff = Math.abs(Math.atan2(Math.sin(slotAngle(world, i) - angle), Math.cos(slotAngle(world, i) - angle)));
    if (diff < bestDiff) {
      bestDiff = diff;
      best = i;
    }
  });
  if (best >= 0) {
    slots[best] = enemy.id;
    enemy.brain.slot = best;
  }
}

export function spawnEnemyOfType(world: World, type: EnemyTypeId, summoned: boolean, extra = false): EnemyState {
  const rules = world.config.rules;
  const keepouts = [{ pos: world.player.pos, radius: rules.spawnSafety.enemy }];
  const pos = safePoint(rules, world.rng, keepouts);
  const enemy = createEnemy(world, enemyDef(world.config, type), pos, world.run.plan.scaling, summoned);
  if (extra) enemy.returns = false;
  return enemy;
}

/**
 * Queue the level population with the intro stagger. A large campaign level
 * comes in two groups of the same mix: every second enemy enters later.
 */
export function queuePopulation(world: World): void {
  const { spawnStagger, intro } = world.config.rules.levelFlow;
  const { from, after } = world.config.progression.groups;
  const types = world.run.plan.population.flatMap((entry) => Array.from({ length: entry.count }, () => entry.type));
  const wait = cardWait(world);
  const inGroups = world.run.mode === 'campaign' && types.length >= from;
  types.forEach((type, i) => {
    const second = inGroups && i % 2 === 1;
    const place = inGroups ? Math.floor(i / 2) : i;
    world.director.queue.push({ type, delay: wait + (second ? intro + after : 0) + place * spawnStagger });
  });
}

/** Queue extra ships, which do not return once destroyed. */
export function queueReinforcements(world: World, types: readonly EnemyTypeId[]): void {
  const stagger = world.config.rules.levelFlow.spawnStagger;
  types.forEach((type, i) => world.director.queue.push({ type, delay: i * stagger, extra: true }));
}

export const directorSystem: System = {
  id: 'director',
  update(world, dt) {
    const d = world.director;
    d.maxTokens = world.run.plan.attackTokens;
    for (const r of d.releases) r.timer -= dt;
    const due = d.releases.filter((r) => r.timer <= 0).length;
    if (due > 0) {
      d.releases = d.releases.filter((r) => r.timer > 0);
      d.tokensInUse = Math.max(0, d.tokensInUse - due);
    }
    const phase = world.flow.phase;
    if (phase !== 'intro' && phase !== 'active' && phase !== 'bossFight') return;
    if (d.respawnPause > 0) {
      d.respawnPause = Math.max(0, d.respawnPause - dt);
    } else {
      for (const req of d.queue) req.delay -= dt;
      const ready = d.queue.filter((r) => r.delay <= 0);
      if (ready.length > 0) {
        // A large wave and reinforcements fill up as enemies are destroyed.
        const room = Math.max(0, (world.run.lemnet === null ? world.config.progression.endless.populationCap : world.config.lemnet.field) - world.enemies.filter((e) => !e.dead).length);
        const entering = world.run.mode === 'endless' ? ready.slice(0, room) : ready;
        d.queue = d.queue.filter((r) => !entering.includes(r));
        for (const req of entering) spawnEnemyOfType(world, req.type, false, req.extra);
      }
    }
    for (const enemy of world.enemies) {
      if (!enemy.dead && enemy.brain.slot === null && usesSlot(enemy.def.movement)) assignSlot(world, enemy);
    }
  },
};
