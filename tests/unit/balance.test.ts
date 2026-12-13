/**
 * Balance guard (design Sections 2 and 5): a headless economy model that
 * derives play-time targets from the data files, so tuning a number cannot
 * silently break the design. Hours are hours of Endless play.
 */
import { shieldSize } from '../../js/modules/endless/ship-mastery.ts';
import { EMPTY_HANGAR } from '../../js/modules/mastery/mastery-tracker.ts';
import { describe, expect, it } from 'vitest';
import type { SpawnTableItem } from '../../js/modules/config/spawn-tables.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import { newHealthPool, resolveHit } from '../../js/modules/combat/health-pool.ts';
import { absorptionOf, hitDamage } from '../../js/modules/endless/endless-damage.ts';
import { campaignEnd, planLevel } from '../../js/modules/progression/level-planner.ts';
import type { HealthPool, World } from '../../js/modules/world/types.ts';


import { appearanceInterval, componentTelemetry } from '../helpers/component-telemetry.ts';
import { config, newWorld } from '../helpers/world.ts';

const cfg = config();
const HOUR = 3600;
const table = cfg.spawnTables.endless;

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

  it('the reactor alone brings every beam goal within 0.4 to 4 hours (spec 20.6)', () => {
    const reactorPerHour = cfg.arsenal.noseBeam.energy.reactorRegen * HOUR;
    const beam = Object.values(cfg.arsenal.noseBeam.stats).map((s) => s.milestone);
    expect(Math.min(...beam) / reactorPerHour).toBeGreaterThanOrEqual(0.4);
    expect(Math.max(...beam) / reactorPerHour).toBeLessThanOrEqual(4);
  });

  // Spec 20.3 (P-06) made Bullets rarity 2 and Ammo Boxes rarity 5: the 5 percent of design Section 2.1 became 7.
  it('pickups alone stay top-ups: under 7 percent of the fabricator income', () => {
    const c = cfg.rules.collectables.kinds;
    const pickupsPerHour =
      (c.bullet.amount * HOUR) / appearanceInterval(table, item('bullet')) +
      (c.bulletPack.amount * HOUR) / appearanceInterval(table, item('bulletPack'));
    expect(pickupsPerHour).toBeGreaterThan(0);
    expect(pickupsPerHour / fabricatorPerHour).toBeLessThan(0.07);
  });
});

describe('economy: component times to maximum (spec 20.3, telemetry)', () => {
  /** Minutes of Endless play to each maximum, recorded in spec 20.3; the model may move 25 percent before the spec is revisited. */
  const targets = {
    structuralIntegrity: 88,
    armourPlating: 128,
    shieldGenerators: 108,
    maneuveringThrusters: 128,
    ammoMagazine: 162,
    energyCell: 1124,
    alienLaser: 8.6,
  } as const;
  const minutes = componentTelemetry(cfg);

  it.each(Object.entries(targets))('%s reaches its maximum within 25 percent of %f minutes', (id, target) => {
    const value = minutes[id as keyof typeof targets];
    expect(value).toBeGreaterThan(target * 0.75);
    expect(value).toBeLessThan(target * 1.25);
  });
});

describe('survival: time to death per sector (design Section 5, spec 20.5)', () => {
  const hull = cfg.endless.components.structuralIntegrity;
  const top = hull.base + hull.step * hull.levels;

  /** Hits of `kind` a ship survives, every hit through damage resolution; the shield is up throughout. */
  function hitsToDestroy(w: World, kind: 'bullet' | 'bossContact', pool: HealthPool): number {
    const damage = hitDamage(w, kind, 0);
    const absorb = absorptionOf(w);
    let hits = 0;
    while (pool.hull > 0 && hits < 10_000) {
      resolveHit(pool, damage, { ...absorb, active: true });
      hits += 1;
    }
    return hits - 1;
  }

  const fresh = (): HealthPool => newHealthPool(shieldSize(cfg, EMPTY_HANGAR.counters), hull.base);

  /**
   * A ship whose Capacitor has a tenth of its goal: about six minutes with
   * the Shield power-up on, so its shield has grown from 50 to about 160 HP.
   */
  const early = (): HealthPool => {
    const capacitor = cfg.arsenal.capacitor.stats.shieldCapacity;
    return newHealthPool(shieldSize(cfg, { ...EMPTY_HANGAR.counters, shieldSeconds: capacitor.milestone / 10 }), hull.base);
  };

  it('a fresh ship with its Shield up survives at least 10 enemy bullets up to sector 50', () => {
    for (const sector of [1, 50]) {
      expect(hitsToDestroy(worldAtSector(sector), 'bullet', fresh())).toBeGreaterThanOrEqual(10);
    }
  });

  it('with a tenth of the Capacitor goal it survives at least 10 enemy bullets up to sector 100', () => {
    expect(hitsToDestroy(worldAtSector(100), 'bullet', early())).toBeGreaterThanOrEqual(10);
  });

  it('a fully upgraded ship survives at least 20 enemy bullets at sector 300', () => {
    const w = worldAtSector(300);
    for (const id of ['structuralIntegrity', 'armourPlating', 'shieldGenerators'] as const) {
      w.run.components[id] = cfg.endless.components[id].levels;
    }
    const pool = newHealthPool({ max: cfg.arsenal.capacitor.stats.shieldCapacity.best, regen: 0 }, top);
    expect(hitsToDestroy(w, 'bullet', pool)).toBeGreaterThanOrEqual(20);
  });

  it('a fresh ship with its Shield up survives at least 3 boss contacts at sector 1, and 4 with a tenth of the Capacitor goal', () => {
    expect(hitsToDestroy(worldAtSector(1), 'bossContact', fresh())).toBeGreaterThanOrEqual(3);
    expect(hitsToDestroy(worldAtSector(1), 'bossContact', early())).toBeGreaterThanOrEqual(4);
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
