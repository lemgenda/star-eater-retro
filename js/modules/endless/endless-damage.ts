/**
 * Damage taken in Endless Mode (design Section 5.2, spec 20.5). Each source
 * has a base amount at sector 1 that grows by `growthPerSector` per sector;
 * beams and hazards drain per second. Body contact allows a short grace
 * period so a touching enemy does not drain the ship every tick. Every hit
 * goes through `resolveHit` once, with the run's Shield Generators and
 * Armour Plating.
 */
import { isDestroyed, resolveHit, type Absorption } from '../combat/health-pool.ts';
import { valueOf } from './components.ts';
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
 * What absorbs a hit now. `scale` is 1 for a single hit and the tick's
 * seconds for continuous damage (beams, hazards): the absorption, the
 * repair and the least hull cost then apply per second, so a beam meets
 * the same rules as a hit of its per-second damage.
 */
export function absorptionOf(world: World, scale = 1): Absorption {
  const generators = valueOf(world, 'shieldGenerators');
  return {
    active: world.powers.shield.status === 'active',
    absorb: generators * scale,
    repair: generators * scale,
    armour: valueOf(world, 'armourPlating') / 100,
    minHull: world.config.endless.damage.minHull * scale,
  };
}

/**
 * Apply a hit to the shield and hull. Returns 'ignored' during contact
 * grace and 'absorbed' when the hull lost nothing. A destroyed hull ends
 * the run like a last life lost.
 */
export function takeDamage(world: World, source: HitSource, amount: number, scale = 1): 'damaged' | 'absorbed' | 'ignored' {
  const p = world.player;
  const pool = p.health;
  if (pool === null) return 'ignored';
  if (bodyContact(source)) {
    if (pool.contactGrace > 0) return 'ignored';
    pool.contactGrace = world.config.endless.damage.contactGrace;
  }
  const result = resolveHit(pool, amount, absorptionOf(world, scale));
  if (result.hullLost <= 0) {
    world.events.enqueue('player:absorbed', { source });
    return 'absorbed';
  }
  world.run.hitThisLevel = true;
  world.run.streak = 0;
  world.events.enqueue('player:damaged', { amount: result.hullLost, shield: pool.shield, hull: pool.hull, source });
  if (isDestroyed(pool)) {
    p.lives = 0;
    world.events.enqueue('player:hit', { livesLeft: 0, source, hullDestroyed: true });
  }
  return 'damaged';
}
