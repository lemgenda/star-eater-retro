/**
 * Endless balance decisions (audit of 2026-12-13,
 * Phase 3: E-01, E-02, E-04, E-05 and E-07).
 */
import { describe, expect, it } from 'vitest';
import type { PerkId } from '../../js/modules/config/endless-schema.ts';
import { resolveDamage } from '../../js/modules/combat/health-pool.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { choosePerk, offerPerks } from '../../js/modules/endless/perks.ts';
import { campaignEnd, endlessScaling, enemyHpScale } from '../../js/modules/progression/level-planner.ts';
import { stepWorld } from '../../js/modules/simulation/simulation.ts';
import { NO_INPUT, type HealthPool, type World } from '../../js/modules/world/types.ts';
import { pilotScore } from '../../js/modules/endless/pilot-score.ts';
import { config, newWorld, runUntil } from '../helpers/world.ts';

const cfg = config();
const e = cfg.progression.endless;
const START = e.startLevel;

function poolOf(w: World): HealthPool {
  const pool = w.player.health;
  if (pool === null) throw new Error('no health pool');
  return pool;
}

describe('E-01: a perk choice opens Endless Mode', () => {
  it('offers perks in the intro of the first sector, once', () => {
    const w = newWorld({ mode: 'endless', startLevel: START, invincible: true });
    expect(w.run.perkOffer).toBeNull();
    stepWorld(w, NO_INPUT, STEP);
    const offer = w.run.perkOffer ?? [];
    expect(offer).toHaveLength(cfg.endless.perks.choices);
    const [first] = offer;
    if (first === undefined) throw new Error('no perk offered');
    expect(choosePerk(w, first)).toBe(true);
    runUntil(w, (x) => x.flow.phase === 'active', 10);
    expect(w.run.perkOffer).toBeNull();
  });

  it('does not offer one on a later sector', () => {
    const w = newWorld({ mode: 'endless', startLevel: START + 1, invincible: true });
    stepWorld(w, NO_INPUT, STEP);
    expect(w.run.perkOffer).toBeNull();
  });
});

describe('E-02: perks stop at their cap', () => {
  it('never offers a perk at its maxPicks and offers nothing once all are capped', () => {
    const w = newWorld({ mode: 'endless', startLevel: START + 1 });
    const salvager = cfg.endless.perks.list.find((p) => p.id === 'salvager');
    if (salvager === undefined) throw new Error('no salvager perk');
    w.run.perks.salvager = salvager.maxPicks;
    for (let i = 0; i < 30; i++) {
      w.run.perkOffer = null;
      offerPerks(w, 'boss');
      expect(w.run.perkOffer).not.toContain('salvager');
    }
    for (const p of cfg.endless.perks.list) w.run.perks[p.id] = p.maxPicks;
    w.run.perkOffer = null;
    offerPerks(w, 'boss');
    expect(w.run.perkOffer).toBeNull();
  });

  it('offers fewer than three when only some perks are left', () => {
    const w = newWorld({ mode: 'endless', startLevel: START + 1 });
    const left: PerkId[] = ['magnet', 'plating'];
    for (const p of cfg.endless.perks.list) if (!left.includes(p.id)) w.run.perks[p.id] = p.maxPicks;
    offerPerks(w, 'boss');
    expect([...(w.run.perkOffer ?? [])].sort()).toEqual([...left].sort());
  });
});

describe('E-04: enemy HP growth slows after its late sector', () => {
  it('grows at the full rate up to fromSector and at share of it after', () => {
    const { enemyHpGrowthPerSector: rate, enemyHpGrowthLate: late } = cfg.endless;
    expect(enemyHpScale(cfg, late.fromSector)).toBeCloseTo(1 + rate * late.fromSector);
    expect(enemyHpScale(cfg, late.fromSector + 100) - enemyHpScale(cfg, late.fromSector)).toBeCloseTo(rate * late.share * 100);
    expect(endlessScaling(cfg, campaignEnd(cfg) + 200).hpScale).toBeCloseTo(enemyHpScale(cfg, 200));
  });
});

function miniBossFight(level: number): World {
  const w = newWorld({ mode: 'endless', startLevel: level, invincible: true });
  runUntil(w, (x) => x.flow.phase === 'bossFight', 10);
  w.enemies.length = 0;
  return w;
}

describe('E-05: the Endless boss drop helps', () => {
  const dropAfterKill = (w: World): string[] => {
    for (const boss of w.bosses) boss.hp = 0;
    stepWorld(w, NO_INPUT, STEP);
    return w.collectables.filter((c) => !c.dead).map((c) => c.kind);
  };

  it('drops a Bullet Pack while the hull is whole', () => {
    expect(dropAfterKill(miniBossFight(e.bossFirst))).toContain('bulletPack');
  });

  it('drops a Welding Set while the hull is damaged', () => {
    const w = miniBossFight(e.bossFirst);
    const pool = poolOf(w);
    resolveDamage(pool, 30, { shieldActive: false, absorption: 0, repair: 0, armour: 0, scale: 1 });
    expect(dropAfterKill(w)).toContain('weldingSet');
  });
});

describe('E-07: big bosses attack faster with the level', () => {
  it('shortens cooldowns by the enemy curve, on top of the score of the player', () => {
    const last = e.bossFirst + 10 * e.bossEvery;
    /** What is left without the share of the score. */
    const byLevel = (level: number): number => {
      const world = miniBossFight(level);
      const [boss] = world.bosses;
      if (boss === undefined) throw new Error('no big boss');
      return boss.cooldownDivisor / (e.bossPaceByScore.start + e.bossPaceByScore.perScore * pilotScore(world));
    };
    expect(byLevel(e.bossFirst)).toBeCloseTo(e.bossCooldownDivisor);
    const ratio = endlessScaling(cfg, e.bossFirst).cooldown / endlessScaling(cfg, last).cooldown;
    expect(ratio).toBeGreaterThan(1);
    expect(byLevel(last)).toBeCloseTo(e.bossCooldownDivisor * ratio);
  });
});
