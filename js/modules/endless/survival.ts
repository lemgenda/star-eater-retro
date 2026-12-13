/**
 * Endless Mode survival (design Section 5.1): a shield and a hull replace
 * lives. The player keeps one "life" as an alive flag; a destroyed hull
 * sets it to 0 and the usual game over follows.
 */
import { newHealthPool, regenPool } from '../combat/health-pool.ts';
import { recordUse } from '../mastery/mastery-tracker.ts';
import { capacityOf } from './components.ts';
import { shieldSize, syncShield } from './ship-mastery.ts';
import { addBullets, isMagazineFull } from '../weapons/magazine.ts';
import { perkBonus } from './perks.ts';
import type { System, World } from '../world/types.ts';

/**
 * Fit a full shield and hull: on entering Endless Mode and on each
 * continue. The shield is the run's Capacitor and Regulator, the hull its
 * Structural Integrity.
 */
export function fitHull(world: World): void {
  const p = world.player;
  p.health = newHealthPool(shieldSize(world.config, world.run.mastery.counters), capacityOf(world, 'structuralIntegrity'));
  p.lives = 1;
}

const playing = (world: World): boolean => world.flow.phase === 'active' || world.flow.phase === 'bossFight';

/**
 * Per-tick Endless bookkeeping during play: the shield follows the
 * Capacitor and the Regulator, counts seconds with the Shield power-up
 * active and regenerates while it is off (spec 20.4), counting the HP
 * regained; the sector
 * clock and the Ammo Fabricator (design Section 2.1), which makes one bullet
 * every `fabricatorInterval` seconds while the magazine has room.
 */
export const survivalSystem: System = {
  id: 'survival',
  update(world, dt) {
    const pool = world.player.health;
    if (pool === null || world.run.mode !== 'endless' || !playing(world)) return;
    syncShield(world, pool);
    const active = world.powers.shield.status === 'active';
    if (active) recordUse(world, 'shieldSeconds', dt);
    const regained = regenPool(pool, dt, !active, 1 + perkBonus(world, 'plating'));
    if (regained > 0) recordUse(world, 'shieldRegained', regained);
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
