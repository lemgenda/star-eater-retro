import { describe, expect, it, vi } from 'vitest';
import { collect, spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { isEligible, rollTurn, updateSpawnTable } from '../../js/modules/collectables/spawn-table.ts';
import { damageBoss, killEnemy, resolvePlayerHit } from '../../js/modules/combat/damage.ts';
import { newHealthPool, regenPool, upgradeShield } from '../../js/modules/combat/health-pool.ts';
import { hitDamage, sectorOf } from '../../js/modules/endless/endless-damage.ts';
import { sectorCleared, sectorQuota } from '../../js/modules/endless/sector-flow.ts';
import { survivalSystem } from '../../js/modules/endless/survival.ts';
import { campaignEnd, enemyHpScale } from '../../js/modules/progression/level-planner.ts';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { createEnemy } from '../../js/modules/enemies/enemy-factory.ts';
import type { EnemyState, HealthPool, World } from '../../js/modules/world/types.ts';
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

/** Test setup: take `amount` from the shield first, then the hull. */
function drain(pool: HealthPool, amount: number): void {
  const fromShield = Math.min(pool.shield, amount);
  pool.shield -= fromShield;
  pool.hull = Math.max(0, pool.hull - (amount - fromShield));
}

function poolOf(w: World): HealthPool {
  const pool = w.player.health;
  if (pool === null) throw new Error('no health pool');
  return pool;
}

describe('health pool (design Section 5.1)', () => {
  it('starts full at the base shield, the given hull, and keeps hangar shield upgrades', () => {
    expect(newHealthPool(rules, NO_SHIP, 100)).toMatchObject({ shield: 100, shieldMax: 100, shieldRegen: 4, hull: 100, hullMax: 100 });
    expect(newHealthPool(rules, { shieldMax: 200, shieldRegen: 6, hullMax: 900 }, 550)).toMatchObject({
      shield: 200,
      shieldRegen: 6,
      hull: 550,
      hullMax: 550,
    });
  });

  it('regenerates the shield only while the Shield power-up is off, never the hull', () => {
    const pool = newHealthPool(rules, NO_SHIP, 100);
    drain(pool, 150);
    regenPool(pool, 2, false);
    expect(pool.shield).toBe(0);
    regenPool(pool, 1.1, true);
    expect(pool.shield).toBeCloseTo(4 * 1.1);
    expect(pool.hull).toBe(50);
  });

  it('caps Shield Upgrades at 500 and 20 per second', () => {
    const pool = newHealthPool(rules, { shieldMax: 495, shieldRegen: 19.9, hullMax: 0 }, 100);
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

  it('hits the hull instead of a life; the Shield power-up opens the shield pool (spec 20.4)', () => {
    const w = endlessWorld();
    expect(resolvePlayerHit(w, 'projectile', null, 10)).toBe('damaged');
    expect(poolOf(w)).toMatchObject({ shield: 100, hull: 90.5 });
    expect(w.player.lives).toBe(1);
    w.powers.shield.status = 'active';
    expect(resolvePlayerHit(w, 'projectile', null, 10)).toBe('absorbed');
    expect(poolOf(w)).toMatchObject({ shield: 91, hull: 91.5 });
  });

  it('still blocks every hit with the testing-only permanent shield', () => {
    const w = newWorld({ mode: 'endless', invincible: true });
    expect(resolvePlayerHit(w, 'projectile', null, 500)).toBe('absorbed');
    expect(poolOf(w).hull).toBe(100);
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

describe('Endless sectors and kills (design Section 5.4)', () => {
  it('clears a sector on its kill quota or after 90 s', () => {
    const w = endlessWorld();
    expect(sectorCleared(w)).toBe(false);
    w.run.progress = sectorQuota(w);
    expect(sectorCleared(w)).toBe(true);
    w.run.progress = 0;
    w.run.sectorTime = rules.sector.survivalFallback;
    expect(sectorCleared(w)).toBe(true);
  });

  it('counts kills toward the quota and drops bullet scrap into the magazine', () => {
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
  it('keeps the first mini-boss as tuned and grows the later ones by the enemy rate', () => {
    const e = config().progression.endless;
    const hpAt = (level: number): number => {
      const w = endlessWorld(level);
      w.bosses = [];
      return createBoss(w, bossDef(w.config, 'meteorCommander'), true, 0, 1).maxHp;
    };
    const def = bossDef(config(), 'meteorCommander');
    const wholeBombs = (share: number): number => Math.ceil((def.hp * share) / def.bombDamage) * def.bombDamage;
    expect(hpAt(e.miniBossFirst)).toBe(wholeBombs(e.miniBossHpScale));
    const later = e.miniBossFirst + 10 * e.miniBossEvery;
    const grown = enemyHpScale(config(), later - campaignEnd(config())) / enemyHpScale(config(), e.miniBossFirst - campaignEnd(config()));
    expect(hpAt(later)).toBe(wholeBombs(e.miniBossHpScale * grown));
    expect(hpAt(later)).toBeGreaterThan(hpAt(e.miniBossFirst + e.miniBossEvery));
    expect(hpAt(e.miniBossFirst + e.miniBossEvery)).toBeGreaterThan(hpAt(e.miniBossFirst));
  });

  it('lose 10% of their maximum HP to an Azure Bomb', () => {
    const w = endlessWorld();
    const boss = createBoss(w, bossDef(w.config, 'meteorCommander'), true, 0, 1);
    boss.transition = 0;
    boss.vulnerable = 0;
    expect(damageBoss(w, boss, 'bomb')).toBe(Math.round(boss.maxHp * 0.1));
  });
});

describe('Endless spawn table and ship pickups (design Section 9)', () => {
  it('drops a queued Welding Set that no longer helps and counts it as missed', () => {
    const w = endlessWorld();
    drain(poolOf(w), 150);
    w.run.spawnTable.clocks.weldingSet = { sinceSpawn: 1e6, misses: 0 };
    w.run.spawnTable.pending = [{ kind: 'weldingSet', delay: 1 }];
    const pool = poolOf(w);
    pool.hull = pool.hullMax;
    const placed: string[] = [];
    updateSpawnTable(w, 2, (kind) => placed.push(kind));
    expect(placed).not.toContain('weldingSet');
    expect(w.run.spawnTable.clocks.weldingSet.misses).toBe(1);
    drain(pool, 150);
    w.run.spawnTable.pending = [{ kind: 'weldingSet', delay: 1 }];
    updateSpawnTable(w, 2, (kind) => placed.push(kind));
    expect(placed).toContain('weldingSet');
  });

  it('offers ship items only when they can help and never a Red Rocket', () => {
    const w = endlessWorld();
    w.run.spawnTable.clocks.weldingSet = { sinceSpawn: 1e6, misses: 0 };
    expect(isEligible(w, 'redRocket')).toBe(false);
    expect(isEligible(w, 'weldingSet')).toBe(false);
    drain(poolOf(w), 150);
    expect(isEligible(w, 'weldingSet')).toBe(true);
  });

  it('rolls at most three winners per turn', () => {
    const w = endlessWorld();
    drain(poolOf(w), 150);
    for (const clock of Object.values(w.run.spawnTable.clocks)) clock.sinceSpawn = 1e6;
    vi.spyOn(w.rng, 'chance').mockReturnValue(true);
    expect(rollTurn(w).length).toBeLessThanOrEqual(rules.spawnTable.maxSpawn);
  });

  it('repairs the hull, recharges the shield and raises Structural Integrity without a refill', () => {
    const w = endlessWorld();
    const pool = poolOf(w);
    drain(pool, 160);
    collect(w, spawnCollectable(w, 'weldingSet', { x: 100, y: 100 }));
    expect(pool.hull).toBe(50);
    collect(w, spawnCollectable(w, 'starEnergy', { x: 100, y: 100 }));
    expect(pool.shield).toBe(25);
    collect(w, spawnCollectable(w, 'structuralElements', { x: 100, y: 100 }));
    expect(pool).toMatchObject({ hull: 50, hullMax: 190 });
    // A retired Hull Plate from an older run counts as Structural Elements.
    collect(w, spawnCollectable(w, 'hullPlate', { x: 100, y: 100 }));
    expect(pool.hullMax).toBe(280);
    expect(w.run.components.structuralIntegrity).toBe(2);
    collect(w, spawnCollectable(w, 'shieldUpgrade', { x: 100, y: 100 }));
    expect(pool.shieldMax).toBe(110);
  });
});
