/**
 * Damage taken in Endless Mode (design Section 5.2). Each source has a base
 * amount at sector 1 that grows by `growthPerSector` per sector; beams and
 * hazards drain per second. Body contact allows a short grace period so a
 * touching enemy does not drain the ship every tick.
 */
import { drainPool, isDestroyed } from '../combat/health-pool.ts';
import { campaignEnd } from '../progression/level-planner.ts';
import type { HitSource } from '../world/events.ts';
import type { ProjectileState, World } from '../world/types.ts';

export type DamageKind = 'contact' | 'bullet' | 'heavy' | 'beam' | 'bossShot' | 'bossContact';

/** Endless sector number: 1 on the first Endless level. */
export const sectorOf = (world: World): number => Math.max(1, world.run.level - campaignEnd(world.config));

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

/**
 * Apply damage to the shield and hull. Returns 'ignored' during contact
 * grace. A destroyed hull ends the run like a last life lost.
 */
export function takeDamage(world: World, source: HitSource, amount: number): 'damaged' | 'ignored' {
  const p = world.player;
  const pool = p.health;
  if (pool === null) return 'ignored';
  if (bodyContact(source)) {
    if (pool.contactGrace > 0) return 'ignored';
    pool.contactGrace = world.config.endless.damage.contactGrace;
  }
  drainPool(pool, amount);
  world.run.hitThisLevel = true;
  world.run.streak = 0;
  world.events.enqueue('player:damaged', { amount, shield: pool.shield, hull: pool.hull, source });
  if (isDestroyed(pool)) {
    p.lives = 0;
    world.events.enqueue('player:hit', { livesLeft: 0, source, hullDestroyed: true });
  }
  return 'damaged';
}
