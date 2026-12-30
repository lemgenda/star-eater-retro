/**
 * Balance guard (design Sections 2 and 5): a headless economy model that
 * derives play-time targets from the data files, so tuning a number cannot
 * silently break the design. Hours are hours of Endless play.
 */
import { describe, expect, it } from 'vitest';
import type { ComponentId } from '../../js/modules/config/endless-schema.ts';
import { rarityItem, type SpawnTableItem } from '../../js/modules/config/spawn-tables.ts';
import { upgradeRarity } from '../../js/modules/endless/components.ts';
import { usesForRank } from '../../js/modules/mastery/mastery-curve.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import { hitDamage } from '../../js/modules/endless/endless-damage.ts';
import { campaignEnd, planLevel } from '../../js/modules/progression/level-planner.ts';
import type { World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const HOUR = 3600;
const table = cfg.spawnTables.endless;

/** Expected seconds between appearances: cooldown, then 15 s turns until a roll succeeds. */
function appearanceInterval(item: SpawnTableItem): number {
  let survive = 1;
  let turns = 0;
  for (let misses = 0; survive > 1e-9; misses++) {
    turns += survive;
    survive *= 1 - Math.min(1, table.baseChance + (item.recovery / 100) * misses);
  }
  return item.cooldown + turns * table.spawnTime;
}

function item(kind: keyof typeof table.items): SpawnTableItem {
  const entry = table.items[kind];
  if (entry === undefined) throw new Error(`no Endless item ${kind}`);
  return entry;
}

function worldAtSector(sector: number): World {
  const w = newWorld({ mode: 'endless', startLevel: campaignEnd(cfg) + 1 });
  w.run.level = campaignEnd(cfg) + sector;
  w.run.plan = planLevel(cfg, w.run.level, w.rng);
  return w;
}

describe('economy: milestone hours (design Sections 2.1 and 2.2)', () => {
  const blaster = cfg.arsenal.starBlaster;
  const fabricatorPerHour = HOUR / blaster.fabricatorInterval;
  const blasterMilestones = Object.values(blaster.stats).map((s) => s.milestone);

  it('the Ammo Fabricator alone brings the gun milestones within 3 to 14 hours of firing', () => {
    expect(Math.min(...blasterMilestones) / fabricatorPerHour).toBeGreaterThanOrEqual(3);
    expect(Math.max(...blasterMilestones) / fabricatorPerHour).toBeLessThanOrEqual(14);
  });

  it('the reactor alone brings the beam goals, Dual Laser included, within 0.4 to 11 hours', () => {
    const reactorPerHour = cfg.arsenal.noseBeam.energy.reactorRegen * HOUR;
    const stats = cfg.arsenal.noseBeam.stats;
    const dual = usesForRank(stats.damagePerSecond, 8, cfg.arsenal.masteryRanks, cfg.arsenal.masteryRankExponent);
    const beam = [...Object.values(stats).map((s) => s.milestone), dual];
    expect(Math.min(...beam) / reactorPerHour).toBeGreaterThanOrEqual(0.4);
    expect(Math.max(...beam) / reactorPerHour).toBeLessThanOrEqual(11);
  });

  // P-20 made Bullets and Ammo Boxes commoner: 6.5 percent measured in Stage 4 (spec 20.8).
  // Since v0.126.0 a Bullet Pack holds at least 5 percent of the magazine (owner, 2026-12-29).
  it('pickups alone stay top-ups: under 10 percent of the fabricator income on a new ship, half on a full one', () => {
    const c = cfg.rules.collectables.kinds;
    const { base, max } = cfg.endless.components.ammoMagazine;
    const pickupsPerHour = (magazine: number): number =>
      (c.bullet.amount * HOUR) / appearanceInterval(item('bullet')) +
      (Math.max(c.bulletPack.amount, cfg.endless.supplyShares.bulletPack * magazine) * HOUR) / appearanceInterval(item('bulletPack'));
    expect(pickupsPerHour(base)).toBeGreaterThan(0);
    expect(pickupsPerHour(base) / fabricatorPerHour).toBeLessThan(0.1);
    expect(pickupsPerHour(max) / fabricatorPerHour).toBeLessThan(0.5);
  });
});

/** Hours to take a component from level 0 to its maximum, each upgrade at its own rarity (spec 20.3). */
function hoursToMaxComponent(id: ComponentId): number {
  const def = cfg.endless.components[id];
  let seconds = 0;
  for (let k = 1; k <= def.steps; k++) seconds += appearanceInterval(rarityItem(cfg.rules.collectables, upgradeRarity(def, k), 1));
  return seconds / HOUR;
}

describe('economy: component grind lengths (spec 20.3, measured in Stage 4)', () => {
  const cases: readonly (readonly [ComponentId, number])[] = [
    ['structuralIntegrity', 1.5],
    ['armourPlating', 2.3],
    ['shieldGenerators', 2.15],
    ['maneuveringThrusters', 2.3],
    ['ammoMagazine', 2.75],
    ['energyCell', 19.95],
  ];

  it.each(cases)('%s maxes out within 25 percent of %f hours', (id, target) => {
    const hours = hoursToMaxComponent(id);
    expect(hours).toBeGreaterThan(target * 0.75);
    expect(hours).toBeLessThan(target * 1.25);
  });
});

describe('survival: time to death per sector (design Section 5)', () => {
  const freshPool = cfg.endless.shield.start + cfg.endless.hull.start;
  const fullPool = cfg.endless.shield.max + cfg.endless.hull.max;

  // The Capacitor starts the shield at 50 HP (spec 20.3, v0.45.0), so a fresh ship has 150 HP, not 200.
  it('a fresh ship survives at least 10 enemy bullets up to sector 50, and 7 at sector 100', () => {
    for (const sector of [1, 50]) {
      expect(freshPool / hitDamage(worldAtSector(sector), 'bullet', 0)).toBeGreaterThanOrEqual(10);
    }
    expect(freshPool / hitDamage(worldAtSector(100), 'bullet', 0)).toBeGreaterThanOrEqual(7);
  });

  it('a fully upgraded ship survives at least 20 enemy bullets at sector 300', () => {
    expect(fullPool / hitDamage(worldAtSector(300), 'bullet', 0)).toBeGreaterThanOrEqual(20);
  });

  it('a fresh ship survives at least 3 boss contacts at sector 1', () => {
    expect(freshPool / hitDamage(worldAtSector(1), 'bossContact', 0)).toBeGreaterThanOrEqual(3);
  });

  it('the mastered gun keeps the weakest enemy at two shots or fewer up to sector 100', () => {
    const best = cfg.arsenal.starBlaster.stats.damage.best;
    const w = worldAtSector(100);
    const def = w.config.enemiesByIndex[0];
    if (def === undefined) throw new Error('no enemies');
    const enemy = createEnemy(w, def, { x: 0, y: 0 }, w.run.plan.scaling, false);
    expect(Math.ceil(enemy.hp / best)).toBeLessThanOrEqual(2);
  });
});
