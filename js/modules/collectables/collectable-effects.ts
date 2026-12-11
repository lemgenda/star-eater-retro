/** Pickup effects (spec 7.3) and the shared collectable factory. */
import type { CollectableKind } from '../config/schemas.ts';
import type { Vec2 } from '../core/vec2.ts';
import { damageBoss, killEnemy } from '../combat/damage.ts';
import { cancelAttack } from '../enemies/attacks.ts';
import { addScore, registerComboPickup } from '../progression/scoring.ts';
import { allocateId } from '../world/world.ts';
import { isSpawnTableKind, markAppeared } from './spawn-clock.ts';
import type { CollectableState, World } from '../world/types.ts';

export function spawnCollectable(
  world: World,
  kind: CollectableKind,
  pos: Vec2,
  options: { life?: number; fadeIn?: number } = {},
): CollectableState {
  const def = world.config.rules.collectables.kinds[kind];
  const item: CollectableState = {
    id: allocateId(world),
    kind,
    pos: { ...pos },
    life: options.life ?? def.life,
    age: 0,
    fadeIn: options.fadeIn ?? 0,
    dead: false,
  };
  world.collectables.push(item);
  if (isSpawnTableKind(kind)) markAppeared(world.run.spawnTable, kind);
  world.events.enqueue('collectable:spawned', { id: item.id, kind });
  return item;
}

export const countOf = (world: World, kind: CollectableKind): number =>
  world.collectables.reduce((n, c) => n + (c.kind === kind && !c.dead ? 1 : 0), 0);

export function applyFreeze(world: World): void {
  const f = world.config.rules.powerups.freeze;
  world.freeze = f.duration;
  world.bossSlow = f.duration;
  for (const enemy of world.enemies) {
    if (!enemy.dead) cancelAttack(world, enemy);
  }
  world.events.enqueue('freeze:started', { duration: f.duration });
}

export function applyPurple(world: World): number {
  let cleared = 0;
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.spawning > 0) continue;
    killEnemy(world, enemy, 'purpleStar');
    cleared += 1;
  }
  for (const proj of world.projectiles) proj.dead = true;
  world.director.respawnPause = world.config.rules.powerups.purple.respawnPause;
  return cleared;
}

/** Apply the pickup effect and scoring; marks the item dead. */
export function collect(world: World, item: CollectableState): void {
  if (item.dead) return;
  item.dead = true;
  const s = world.config.rules.scoring;
  const p = world.player;
  let score = 0;
  switch (item.kind) {
    case 'goldStar':
      world.run.progress += 1;
      score = s.goldStar;
      break;
    case 'greenStar':
      applyFreeze(world);
      score = s.greenStar;
      break;
    case 'blueStar':
      p.starPower = world.config.rules.powerups.starPower.duration;
      score = s.blueStar;
      world.events.enqueue('powerup:changed', { id: 'starPower', status: 'active' });
      break;
    case 'purpleStar':
      score = applyPurple(world) * s.purplePerEnemy;
      break;
    case 'redRocket':
      if (p.lives < world.config.rules.player.maxLives) {
        p.lives += 1;
        world.events.enqueue('player:lifeGained', { lives: p.lives });
      }
      break;
    case 'azureBomb': {
      const boss = world.bosses.find((b) => !b.dead);
      if (boss !== undefined) damageBoss(world, boss, 'bomb');
      score = s.azureBomb;
      break;
    }
  }
  const comboBonus = item.kind === 'redRocket' ? 0 : registerComboPickup(world);
  addScore(world, score + comboBonus);
  world.events.enqueue('collectable:collected', {
    kind: item.kind,
    score: score + comboBonus,
    combo: world.run.combo,
    pos: { ...item.pos },
  });
}
