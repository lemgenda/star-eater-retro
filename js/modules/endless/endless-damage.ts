/**
 * Damage taken in Endless Mode (design Section 5.2, spec 20.4). Each source
 * has a base amount at sector 1 that grows by `growthPerSector` per sector;
 * beams and hazards drain per second. Body contact allows a short grace
 * period so a touching enemy does not drain the ship every tick. Every
 * source ends in `takeDamage`, the one path to `resolveDamage`.
 */
import { isDestroyed, resolveDamage, type DamageGuard } from '../combat/health-pool.ts';
import { componentLevel, componentValue } from './components.ts';
import { campaignEnd } from '../progression/level-planner.ts';
import type { HitSource } from '../world/events.ts';
import type { ProjectileState, World } from '../world/types.ts';

export type DamageKind = 'contact' | 'bullet' | 'heavy' | 'beam' | 'bossShot' | 'bossContact';

/** Endless sector number: 1 on the first Endless level. LemNet stays there, so its units are worth their price in every round. */
export const sectorOf = (world: World): number => (world.run.lemnet === null ? Math.max(1, world.run.level - campaignEnd(world.config)) : 1);

export function projectileDamageKind(proj: ProjectileState): DamageKind {
  if (proj.fromBoss) return 'bossShot';
  return proj.kind === 'burst' ? 'bullet' : 'heavy';
}

/** Damage for one hit (or one tick of a beam, over `dt` seconds) at the current sector. */
export function hitDamage(world: World, kind: DamageKind, dt: number): number {
  const d = world.config.endless.damage;
  const base = {
    contact: d.contact,
    bullet: d.bullet,
    heavy: d.heavy,
    beam: d.beamPerSecond * dt,
    bossShot: d.bossMin,
    bossContact: d.bossMax,
  }[kind];
  return base * (1 + d.growthPerSector * (sectorOf(world) - 1));
}

const bodyContact = (source: HitSource): boolean => source === 'contact' || source === 'boss';

/** The ship's defences against one hit; `scale` is 1 for a hit and `dt` for per-second damage. */
export function damageGuard(world: World, scale: number): DamageGuard {
  return {
    shieldActive: world.powers.shield.status === 'active',
    absorption: componentValue(world, 'shieldGenerators'),
    repair: componentLevel(world, 'shieldGenerators'),
    armour: componentValue(world, 'armourPlating'),
    scale,
  };
}

/**
 * Apply damage through the shield and hull (spec 20.4). Returns 'ignored'
 * during contact grace. A destroyed hull costs a life: the only one
 * in Survival, which ends the run, one of several in Santa Adventure. `scale` is `dt` for beams and hazards, which deal damage per
 * second, and 1 for every other hit.
 */
export function takeDamage(world: World, source: HitSource, amount: number, scale = 1): 'damaged' | 'ignored' {
  const p = world.player;
  const pool = p.health;
  // A second hit in the tick that destroyed the hull must not cost another life.
  if (pool === null || isDestroyed(pool)) return 'ignored';
  if (bodyContact(source)) {
    if (pool.contactGrace > 0) return 'ignored';
    pool.contactGrace = world.config.endless.damage.contactGrace;
  }
  const outcome = resolveDamage(pool, amount, damageGuard(world, scale));
  world.run.hitThisLevel = true;
  world.run.pilot.log.hullLost += outcome.hullLost / pool.hullMax;
  world.run.streak = 0;
  world.events.enqueue('player:damaged', { amount, shield: pool.shield, hull: pool.hull, source });
  if (outcome.hullLost === 0) world.events.enqueue('player:absorbed', { source });
  if (isDestroyed(pool)) {
    // Santa Adventure has lives: one is lost, and the level starts over (level-flow.ts).
    p.lives = world.run.santa === null ? 0 : p.lives - 1;
    world.events.enqueue('player:hit', { livesLeft: p.lives, source, hullDestroyed: p.lives <= 0 });
  }
  return 'damaged';
}
