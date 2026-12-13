/**
 * Endless Mode survival (design Section 5.1): a shield and a hull replace
 * lives. The player keeps one "life" as an alive flag; a destroyed hull
 * sets it to 0 and the usual game over follows.
 */
import { newHealthPool, regenPool, shipUpgradesOf } from '../combat/health-pool.ts';
import { capacityOf } from './components.ts';
import { addBullets, isMagazineFull } from '../weapons/magazine.ts';
import { perkBonus } from './perks.ts';
import type { ShipUpgrades, System, World } from '../world/types.ts';

const best = (a: ShipUpgrades, b: ShipUpgrades): ShipUpgrades => ({
  shieldMax: Math.max(a.shieldMax, b.shieldMax),
  shieldRegen: Math.max(a.shieldRegen, b.shieldRegen),
  hullMax: Math.max(a.hullMax, b.hullMax),
});

/**
 * Fit a full shield and hull: on entering Endless Mode and on each
 * continue. Shield upgrades from the hangar and from this run are kept;
 * the hull is the run's Structural Integrity.
 */
export function fitHull(world: World): void {
  const p = world.player;
  const current = p.health === null ? world.run.hangar.ship : best(world.run.hangar.ship, shipUpgradesOf(p.health));
  p.health = newHealthPool(world.config.endless, current, capacityOf(world, 'structuralIntegrity'));
  p.lives = 1;
}

const playing = (world: World): boolean => world.flow.phase === 'active' || world.flow.phase === 'bossFight';

/**
 * Per-tick Endless bookkeeping during play: shield regeneration while the
 * Shield power-up is off (spec 20.4), the sector
 * clock and the Ammo Fabricator (design Section 2.1), which makes one bullet
 * every `fabricatorInterval` seconds while the magazine has room.
 */
export const survivalSystem: System = {
  id: 'survival',
  update(world, dt) {
    const pool = world.player.health;
    if (pool === null || world.run.mode !== 'endless' || !playing(world)) return;
    regenPool(pool, dt, world.powers.shield.status !== 'active', 1 + perkBonus(world, 'plating'));
    if (world.flow.phase === 'active') world.run.sectorTime += dt;
    const a = world.run.arsenal;
    if (!a.blaster || isMagazineFull(world)) {
      a.fabricator = 0;
      return;
    }
    a.fabricator += dt;
    const interval = world.config.arsenal.starBlaster.fabricatorInterval;
    if (a.fabricator >= interval) {
      a.fabricator -= interval;
      addBullets(world, 1);
    }
  },
};
