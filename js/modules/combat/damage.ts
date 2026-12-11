/** Damage resolution with the fixed priority of spec Section 8.7. */
import { fromAngle, normalize, sub, add, scale, type Vec2 } from '../core/vec2.ts';
import { addScore, breakCombo } from '../progression/scoring.ts';
import { clampToArena } from '../world/arena.ts';
import type { HitSource, KillCause } from '../world/events.ts';
import type { BossState, EnemyState, World } from '../world/types.ts';

/** Shield power-up active, or the testing-only permanent shield. */
export const isShielded = (world: World): boolean =>
  world.powers.shield.status === 'active' || world.options.invincible === true;

export type HitOutcome = 'killedEnemy' | 'ignored' | 'absorbed' | 'invulnerable' | 'lifeLost';

/** Push the player `distance` px away from `from`, clamped to the arena. */
export function knockPlayer(world: World, from: Vec2, dist: number): void {
  const p = world.player;
  let dir = normalize(sub(p.pos, from));
  if (dir.x === 0 && dir.y === 0) dir = fromAngle(-Math.PI / 2);
  p.pos = clampToArena(world.config.rules, add(p.pos, scale(dir, dist)), world.config.rules.player.hurtRadius).pos;
}

export function knockEnemy(world: World, enemy: EnemyState, from: Vec2, dist: number): void {
  let dir = normalize(sub(enemy.pos, from));
  if (dir.x === 0 && dir.y === 0) dir = fromAngle(Math.PI / 2);
  enemy.pos = clampToArena(world.config.rules, add(enemy.pos, scale(dir, dist)), enemy.def.size / 2).pos;
}

export function killEnemy(world: World, enemy: EnemyState, cause: KillCause): void {
  if (enemy.dead) return;
  enemy.dead = true;
  const s = world.config.rules.scoring;
  const base = Math.round(enemy.def.points * enemy.pointsScale);
  const points = base + (cause === 'starPower' ? s.starPowerKillBonus : 0);
  addScore(world, points);
  world.run.levelKillPoints += points;
  world.events.enqueue('enemy:killed', { id: enemy.id, type: enemy.def.id, points, cause, pos: { ...enemy.pos } });
  if (!enemy.summoned && world.run.plan.kind === 'normal') {
    world.director.queue.push({ type: enemy.def.id, delay: world.config.rules.levelFlow.respawnDelay });
  }
}

/** Apply `hits` damage to an enemy; returns true when it dies. */
export function damageEnemy(world: World, enemy: EnemyState, hits: number, cause: KillCause): boolean {
  enemy.hp -= hits;
  if (enemy.hp <= 0) {
    killEnemy(world, enemy, cause);
    return true;
  }
  return false;
}

export function loseLife(world: World, source: HitSource): void {
  const p = world.player;
  const rules = world.config.rules;
  p.lives -= 1;
  p.invulnerable = rules.player.invulnerability;
  p.sinceHit = 0;
  world.run.hitThisLevel = true;
  breakCombo(world);
  // Mercy rule: clear enemy projectiles near the player.
  for (const proj of world.projectiles) {
    if (Math.hypot(proj.pos.x - p.pos.x, proj.pos.y - p.pos.y) <= rules.player.mercyRadius) {
      proj.dead = true;
    }
  }
  world.events.enqueue('player:hit', { livesLeft: p.lives, source });
}

/**
 * Resolve a hazard touching the player. `enemy` is set when the hazard is a
 * regular enemy body (Star Power kills it, the Shield freezes it).
 */
export function resolvePlayerHit(world: World, source: HitSource, enemy: EnemyState | null): HitOutcome {
  const p = world.player;
  const powers = world.config.rules.powerups;
  if (p.starPower > 0) {
    if (enemy !== null) {
      killEnemy(world, enemy, 'starPower');
      return 'killedEnemy';
    }
    return 'ignored';
  }
  if (isShielded(world)) {
    if (enemy !== null) {
      knockEnemy(world, enemy, p.pos, powers.shield.knockback);
      const stats = world.run.unlocks.has('extendedPower') ? powers.shield.extended : powers.shield.base;
      enemy.frozen = Math.max(enemy.frozen, stats.freeze);
    }
    world.events.enqueue('player:absorbed', { source });
    return 'absorbed';
  }
  if (p.invulnerable > 0) return 'invulnerable';
  loseLife(world, source);
  return 'lifeLost';
}

export type BossDamageSource = 'bomb' | 'ionPulse' | 'starPower' | 'eye';

export function bossDamageAmount(world: World, boss: BossState, source: BossDamageSource): number {
  const r = world.config.rules.bossRules;
  const hits = { bomb: 1, ionPulse: r.ionPulseHits, starPower: r.starPowerHits, eye: r.eyeHits }[source];
  const multiplier = boss.vulnerable > 0 ? r.vulnerableMultiplier : 1;
  return hits * boss.def.bombDamage * multiplier;
}

/** Damage a boss; returns the amount applied (0 while in a transition). */
export function damageBoss(world: World, boss: BossState, source: BossDamageSource): number {
  if (boss.dead || boss.transition > 0) return 0;
  const amount = bossDamageAmount(world, boss, source);
  boss.hp = Math.max(0, boss.hp - amount);
  world.events.enqueue('boss:damaged', { boss: boss.def.id, hp: boss.hp, max: boss.maxHp, amount });
  return amount;
}
