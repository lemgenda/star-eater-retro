import { describe, expect, it, vi } from 'vitest';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { isEligible, rollTurn, updateSpawnTable } from '../../js/modules/collectables/spawn-table.ts';
import { damageBoss, killEnemy, resolvePlayerHit } from '../../js/modules/combat/damage.ts';
import { newHealthPool, regenPool, resolveDamage, upgradeShield } from '../../js/modules/combat/health-pool.ts';
import { hitDamage, sectorOf } from '../../js/modules/endless/endless-damage.ts';
import { survivalSystem } from '../../js/modules/endless/survival.ts';
import { campaignEnd, enemyHpScale } from '../../js/modules/progression/level-planner.ts';
import { wholeBombs } from '../../js/modules/bosses/boss-hull.ts';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { BOSS_IDS, type BossId } from '../../js/modules/config/schemas.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import type { BossState, EnemyState, HealthPool, World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';

const rules = config().endless;
const ENDLESS_START = campaignEnd(config()) + 1;
const NO_SHIP = { shieldMax: 0, shieldRegen: 0, hullMax: 0 };

function endlessWorld(level = ENDLESS_START): World {
  const w = newWorld({ mode: 'endless', startLevel: level });
  w.flow.phase = 'active';
  w.player.invulnerable = 0;
  return w;
}

function anEnemy(w: World): EnemyState {
  const def = w.config.enemiesByIndex[0];
  if (def === undefined) throw new Error('no enemies');
  return createEnemy(w, def, { x: 200, y: 200 }, w.run.plan.scaling, false);
}

function poolOf(w: World): HealthPool {
  const pool = w.player.health;
  if (pool === null) throw new Error('no health pool');
  return pool;
}

/** Test setup: wear the pool down as an open, unarmoured shield would, shield first. */
const wear = (pool: HealthPool, amount: number): void => {
  resolveDamage(pool, amount, { shieldActive: true, absorption: 0, repair: 0, armour: 0, scale: 1 });
};

describe('health pool (design Section 5.1)', () => {
  it('starts full at the base values and keeps hangar upgrades', () => {
    // The Capacitor and Regulator start values (spec 20.3).
    expect(newHealthPool(rules, NO_SHIP)).toMatchObject({ shield: 50, shieldMax: 50, shieldRegen: 1, hull: 100, hullMax: 100 });
    expect(newHealthPool(rules, { shieldMax: 200, shieldRegen: 6, hullMax: 1200 })).toMatchObject({
      shield: 200,
      shieldRegen: 6,
      hull: 1000,
      hullMax: 1000,
    });
  });

  it('regenerates the shield only while the Shield power-up recharges, never the hull (O-01)', () => {
    const pool = newHealthPool(rules, NO_SHIP);
    wear(pool, 100);
    regenPool(pool, 5, false);
    expect(pool.shield).toBe(0);
    regenPool(pool, 1.1, true);
    expect(pool.shield).toBeCloseTo(rules.shield.regen * 1.1);
    expect(pool.hull).toBe(50);
  });

  it('caps Shield Upgrades at 500 and 20 per second', () => {
    const pool = newHealthPool(rules, { shieldMax: 495, shieldRegen: 19.9, hullMax: 0 });
    upgradeShield(pool, rules);
    expect(pool.shieldMax).toBe(500);
    expect(pool.shieldRegen).toBe(20);
  });
});

describe('Endless damage (design Section 5.2)', () => {
  it('uses the base table at sector 1 and grows 1% per sector', () => {
    const w = endlessWorld();
    expect(sectorOf(w)).toBe(1);
    expect(hitDamage(w, 'contact', 0)).toBe(25);
    expect(hitDamage(w, 'bullet', 0)).toBe(10);
    expect(hitDamage(w, 'heavy', 0)).toBe(20);
    expect(hitDamage(w, 'beam', 0.5)).toBe(15);
    w.run.level = ENDLESS_START + 10;
    expect(hitDamage(w, 'bullet', 0)).toBeCloseTo(11);
  });

  it('takes a hit on the hull with the shield down, and through the shield with the Shield power-up (O-01)', () => {
    const w = endlessWorld();
    expect(resolvePlayerHit(w, 'projectile', null, 10)).toBe('damaged');
    expect(poolOf(w)).toMatchObject({ shield: 50, hull: 90 });
    expect(w.player.lives).toBe(1);
    w.powers.shield.status = 'active';
    expect(resolvePlayerHit(w, 'projectile', null, 10)).toBe('damaged');
    // Shield Generators at level 0 absorb 1 (DA) and repair nothing.
    expect(poolOf(w)).toMatchObject({ shield: 41, hull: 90 });
  });

  it('gives body contact a 0.5 s grace period', () => {
    const w = endlessWorld();
    expect(resolvePlayerHit(w, 'contact', null, 25)).toBe('damaged');
    expect(resolvePlayerHit(w, 'contact', null, 25)).toBe('ignored');
    survivalSystem.update(w, 0.5);
    expect(resolvePlayerHit(w, 'contact', null, 25)).toBe('damaged');
  });

  it('ends the run when the hull reaches 0', () => {
    const w = endlessWorld();
    resolvePlayerHit(w, 'projectile', null, 200);
    expect(poolOf(w).hull).toBe(0);
    expect(w.player.lives).toBe(0);
  });
});

describe('Endless kills (design Section 5.4)', () => {
  it('counts kills toward the mission and drops bullet scrap into the magazine', () => {
    const w = endlessWorld();
    w.run.arsenal.capacity = 20;
    w.run.arsenal.bullets = 0;
    vi.spyOn(w.rng, 'chance').mockReturnValue(true);
    killEnemy(w, anEnemy(w), 'starBlaster');
    expect(w.run.progress).toBe(1);
    expect(w.run.arsenal.bullets).toBe(1);
  });

  it('awards a Purple Star after 25 kills without damage', () => {
    const w = endlessWorld();
    w.run.streak = rules.purpleStreak - 1;
    killEnemy(w, anEnemy(w), 'starBlaster');
    expect(w.run.purpleDue).toBe(1);
  });

  it('fabricates one bullet every 2 s while the magazine has room', () => {
    const w = endlessWorld();
    w.run.arsenal.blaster = true;
    w.run.arsenal.capacity = 20;
    w.run.arsenal.bullets = 0;
    survivalSystem.update(w, 1.9);
    expect(w.run.arsenal.bullets).toBe(0);
    survivalSystem.update(w, 0.1);
    expect(w.run.arsenal.bullets).toBe(1);
  });
});

describe('Endless bosses (design Section 5.3)', () => {
  it('keeps the first big boss as tuned and grows the later ones by the enemy rate', () => {
    const e = config().progression.endless;
    const hpAt = (level: number): number => {
      const w = endlessWorld(level);
      // A player that does not change, so only the level counts.
      w.config = { ...w.config, difficulty: { ...w.config.difficulty, active: false } };
      w.bosses = [];
      return createBoss(w, bossDef(w.config, 'meteorCommander'), true, 0, 1).maxHp;
    };
    const def = bossDef(config(), 'meteorCommander');
    expect(hpAt(e.bossFirst)).toBe(wholeBombs(def, e.bossHull.meteorCommander));
    const later = e.bossFirst + 10 * e.bossEvery;
    const grown = enemyHpScale(config(), later - campaignEnd(config())) / enemyHpScale(config(), e.bossFirst - campaignEnd(config()));
    expect(hpAt(later)).toBe(wholeBombs(def, e.bossHull.meteorCommander * grown));
    expect(hpAt(later)).toBeGreaterThan(hpAt(e.bossFirst + e.bossEvery));
    expect(hpAt(e.bossFirst + e.bossEvery)).toBeGreaterThan(hpAt(e.bossFirst));
  });

  it('are tougher and faster for a better player, and last more than a few shots', () => {
    const bossFor = (form: number, boss: BossId): BossState => {
      const w = endlessWorld(config().progression.endless.bossFirst);
      w.run.pilot.form = form;
      w.bosses = [];
      return createBoss(w, bossDef(w.config, boss), true, 0, 1);
    };
    for (const boss of BOSS_IDS) {
      const [weak, strong] = [bossFor(0, boss), bossFor(1, boss)];
      expect(strong.maxHp, boss).toBeGreaterThan(weak.maxHp);
      expect(strong.cooldownDivisor, boss).toBeGreaterThan(weak.cooldownDivisor);
      // The strongest single shot takes 40.
      expect(weak.maxHp, boss).toBeGreaterThanOrEqual(7 * config().arsenal.starBlaster.stats.damage.best);
    }
  });

  it('lose the same share of their maximum HP to every Azure Bomb', () => {
    const w = endlessWorld();
    const boss = createBoss(w, bossDef(w.config, 'meteorCommander'), true, 0, 1);
    boss.transition = 0;
    boss.vulnerable = 0;
    expect(damageBoss(w, boss, 'bomb')).toBe(Math.round(boss.maxHp * config().endless.azureBombBossShare));
  });
});

describe('Endless spawn table and ship pickups (design Section 9)', () => {
  it('drops a queued Welding Set that no longer helps and counts it as missed', () => {
    const w = endlessWorld();
    wear(poolOf(w), 150);
    w.run.spawnTable.clocks.weldingSet = { sinceSpawn: 1e6, misses: 0 };
    w.run.spawnTable.pending = [{ kind: 'weldingSet', delay: 1 }];
    const pool = poolOf(w);
    pool.hull = pool.hullMax;
    const placed: string[] = [];
    updateSpawnTable(w, 2, (kind) => placed.push(kind));
    expect(placed).not.toContain('weldingSet');
    expect(w.run.spawnTable.clocks.weldingSet.misses).toBe(1);
    wear(pool, 150);
    w.run.spawnTable.pending = [{ kind: 'weldingSet', delay: 1 }];
    updateSpawnTable(w, 2, (kind) => placed.push(kind));
    expect(placed).toContain('weldingSet');
  });

  it('offers ship items only when they can help and never a Red Rocket', () => {
    const w = endlessWorld();
    w.run.spawnTable.clocks.weldingSet = { sinceSpawn: 1e6, misses: 0 };
    expect(isEligible(w, 'redRocket')).toBe(false);
    expect(isEligible(w, 'weldingSet')).toBe(false);
    wear(poolOf(w), 150);
    expect(isEligible(w, 'weldingSet')).toBe(true);
  });

  it('rolls at most three winners per turn', () => {
    const w = endlessWorld();
    wear(poolOf(w), 150);
    for (const clock of Object.values(w.run.spawnTable.clocks)) clock.sinceSpawn = 1e6;
    vi.spyOn(w.rng, 'chance').mockReturnValue(true);
    expect(rollTurn(w).length).toBeLessThanOrEqual(rules.spawnTable.maxSpawn);
  });

  it('repairs, plates and upgrades the ship', () => {
    const w = endlessWorld();
    const pool = poolOf(w);
    wear(pool, 110);
    collect(w, spawnCollectable(w, 'weldingSet', { x: 100, y: 100 }));
    expect(pool.hull).toBe(70);
    collect(w, spawnCollectable(w, 'hullPlate', { x: 100, y: 100 }));
    expect(pool).toMatchObject({ hull: 80, hullMax: 110 });
    collect(w, spawnCollectable(w, 'shieldUpgrade', { x: 100, y: 100 }));
    expect(pool.shieldMax).toBe(60);
    expect(pool.shieldRegen).toBeCloseTo(1.4);
  });
});
