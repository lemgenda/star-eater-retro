/** Damage resolution with the fixed priority of spec Section 8.7. */
import { fromAngle, normalize, sub, add, scale, type Vec2 } from '../core/vec2.ts';
import { takeDamage } from '../endless/endless-damage.ts';
import { enemyPoints } from '../endless/kill-points.ts';
import { onEndlessKill } from '../endless/endless-kills.ts';
import { countMissionKill, enemiesReturn } from '../endless/mission-flow.ts';
import { addScore, breakCombo, paid } from '../progression/scoring.ts';
import { isTarget } from '../bosses/boss-target.ts';
import { clampToArena } from '../world/arena.ts';
import type { HitSource } from '../world/events.ts';
import type { KillCause } from '../../../shared/stats-contract.ts';
import type { BossState, EnemyState, World } from '../world/types.ts';

/** Shield power-up active, or the testing-only permanent shield. */
export const isShielded = (world: World): boolean =>
  world.powers.shield.status === 'active' || world.options.invincible === true;

/**
 * Whether the Shield power-up blocks a hit outright: always in the
 * campaign and with the invincible option. In Endless the power-up
 * switches the shield pool on instead, and the hit goes through damage
 * resolution (owner, O-01; spec 20.4).
 */
export const shieldBlocks = (world: World): boolean =>
  world.options.invincible === true || (world.powers.shield.status === 'active' && world.player.health === null);

/**
 * Admin Killer Ram: touching a boss ends it at once, even mid-transition.
 * The boss system marks it dead on its next update.
 */
export function ramBoss(world: World, boss: BossState): void {
  if (boss.dead || boss.hp <= 0) return;
  const amount = boss.hp;
  boss.hp = 0;
  world.events.enqueue('boss:damaged', { boss: boss.def.id, hp: 0, max: boss.maxHp, amount });
}

export type HitOutcome = 'killedEnemy' | 'ignored' | 'absorbed' | 'invulnerable' | 'lifeLost' | 'damaged';

/** Push the player `distance` px away from `from`, clamped to the arena. */
export function knockPlayer(world: World, from: Vec2, dist: number): void {
  const p = world.player;
  let dir = normalize(sub(p.pos, from));
  if (dir.x === 0 && dir.y === 0) dir = fromAngle(-Math.PI / 2);
  p.pos = clampToArena(world.config.rules, add(p.pos, scale(dir, dist)), world.config.rules.player.hurtRadius).pos;
}

function knockEnemy(world: World, enemy: EnemyState, from: Vec2, dist: number): void {
  let dir = normalize(sub(enemy.pos, from));
  if (dir.x === 0 && dir.y === 0) dir = fromAngle(Math.PI / 2);
  enemy.pos = clampToArena(world.config.rules, add(enemy.pos, scale(dir, dist)), enemy.def.size / 2).pos;
}

export function killEnemy(world: World, enemy: EnemyState, cause: KillCause | 'wingman'): void {
  if (enemy.dead) return;
  enemy.dead = true;
  const own = cause !== 'wingman';
  const s = world.config.rules.scoring;
  const base = Math.round(enemyPoints(world, enemy.def) * enemy.pointsScale);
  const points = !own ? 0 : paid(world, base + (cause === 'starPower' ? s.starPowerKillBonus : 0));
  addScore(world, points);
  world.run.levelKillPoints += points;
  world.events.enqueue('enemy:killed', { id: enemy.id, type: enemy.def.id, points, cause, pos: { ...enemy.pos } });
  if (world.run.mode === 'endless') {
    if (own) onEndlessKill(world, enemy);
    else countMissionKill(world, enemy);
  }
  if (enemy.returns && enemiesReturn(world)) {
    world.director.queue.push({ type: enemy.def.id, delay: world.config.rules.levelFlow.respawnDelay });
  }
}

/** Apply `hits` damage to an enemy; returns true when it dies. */
export function damageEnemy(world: World, enemy: EnemyState, hits: number, cause: KillCause | 'wingman'): boolean {
  enemy.hp -= hits;
  if (enemy.hp <= 0) {
    killEnemy(world, enemy, cause);
    return true;
  }
  return false;
}

function loseLife(world: World, source: HitSource): void {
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
  world.events.enqueue('player:hit', { livesLeft: p.lives, source, hullDestroyed: false });
}

/**
 * Resolve a hazard touching the player. `enemy` is set when the hazard is a
 * regular enemy body (Star Power kills it, the Shield freezes it). In
 * Endless Mode `damage` drains the shield and hull instead of a life.
 */
export function resolvePlayerHit(world: World, source: HitSource, enemy: EnemyState | null, damage = 0, scale = 1): HitOutcome {
  const p = world.player;
  const powers = world.config.rules.powerups;
  if (p.starPower > 0) {
    // Campaign Star Power kills on contact; in Endless Mode its aura burns instead (design 4.3).
    if (enemy !== null && world.run.mode !== 'endless') {
      killEnemy(world, enemy, 'starPower');
      return 'killedEnemy';
    }
    return 'ignored';
  }
  if (isShielded(world) && enemy !== null) {
    knockEnemy(world, enemy, p.pos, powers.shield.knockback);
    const stats = world.run.unlocks.has('extendedPower') ? powers.shield.extended : powers.shield.base;
    enemy.frozen = Math.max(enemy.frozen, stats.freeze);
  }
  if (shieldBlocks(world)) {
    world.events.enqueue('player:absorbed', { source });
    return 'absorbed';
  }
  if (p.invulnerable > 0) return 'invulnerable';
  if (p.health !== null) return takeDamage(world, source, damage, scale);
  loseLife(world, source);
  return 'lifeLost';
}

export type BossDamageSource = 'bomb' | 'ionPulse' | 'starPower' | 'eye';

export function bossDamageAmount(world: World, boss: BossState, source: BossDamageSource): number {
  const r = world.config.rules.bossRules;
  const multiplier = boss.vulnerable > 0 ? r.vulnerableMultiplier : 1;
  // In Endless Mode an Azure Bomb removes a share of the hull of the big boss (design 5.3); a mini boss has less of it.
  if (source === 'bomb' && world.run.mode === 'endless') {
    const full = boss.skill === null ? boss.maxHp : boss.maxHp / world.config.miniBosses.survival.hull;
    const share = world.run.lemnet === null ? world.config.endless.azureBombBossShare : world.config.lemnet.bombShare;
    return Math.round(full * share) * multiplier;
  }
  const hits = { bomb: 1, ionPulse: r.ionPulseHits, starPower: r.starPowerHits, eye: r.eyeHits }[source];
  return hits * boss.def.bombDamage * multiplier;
}

/** Apply a resolved boss-damage amount; returns 0 during a transition and for the unmarked one of a pair. */
function applyBossDamage(world: World, boss: BossState, amount: number): number {
  if (boss.dead || boss.transition > 0 || !isTarget(world, boss)) return 0;
  boss.hp = Math.max(0, boss.hp - amount);
  world.events.enqueue('boss:damaged', { boss: boss.def.id, hp: boss.hp, max: boss.maxHp, amount });
  return amount;
}

/** Damage a boss; the source calculation already includes its vulnerability multiplier. */
export function damageBoss(world: World, boss: BossState, source: BossDamageSource): number {
  return applyBossDamage(world, boss, bossDamageAmount(world, boss, source));
}

/**
 * Apply a continuous/raw amount to a boss. Unlike bossDamageAmount, the
 * caller supplies the base amount, so apply the vulnerability window here.
 */
export function damageBossBy(world: World, boss: BossState, amount: number): number {
  const multiplier = boss.vulnerable > 0 ? world.config.rules.bossRules.vulnerableMultiplier : 1;
  return applyBossDamage(world, boss, amount * multiplier);
}
