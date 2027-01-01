import { describe, expect, it } from 'vitest';
import { maxScore } from '../../shared/score-bounds.ts';
import { extractWorldObservation } from '../../js/modules/ai/world-view.ts';
import { bossDamageAmount } from '../../js/modules/combat/damage.ts';
import { buildConfig, bundledRawConfig, type RawConfig } from '../../js/modules/config/game-config.ts';
import { Rng } from '../../js/modules/core/rng.ts';
import { chooseMiniBosses } from '../../js/modules/endless/boss-choice.ts';
import { isSurvivalMiniLevel, mostMiniBosses, survivalMiniBosses, survivalReward } from '../../js/modules/endless/mini-boss-levels.ts';
import { headStartAfter } from '../../js/modules/progression/head-start.ts';
import { captureRun, restoreRun } from '../../js/modules/saves/run-snapshot.ts';
import { bossNames, miniBossReward } from '../../js/modules/ui/mini-boss-words.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { config, newWorld, run, runUntil } from '../helpers/world.ts';

const survival = config().miniBosses.survival;
const levels = Array.from({ length: 60 }, (_, i) => 76 + i).filter((level) => isSurvivalMiniLevel(config(), level));
const world = (level: number, seed = 1): World => newWorld({ mode: 'endless', startLevel: level, invincible: true, seed });
const fight = (w: World): World => {
  runUntil(w, (x) => x.flow.phase === 'bossFight', 10);
  return w;
};
const average = (level: number, score: number): number => {
  let sum = 0;
  for (let seed = 1; seed <= 40; seed++) sum += chooseMiniBosses(config(), new Rng(seed), level, score).reduce((s, m) => s + m.threat, 0);
  return sum / 40;
};

describe('mini boss levels of Survival', () => {
  it('come every fifth level between the big bosses', () => {
    expect(levels).toEqual([80, 85, 95, 100, 110, 115, 125, 130]);
    expect(isSurvivalMiniLevel(config(), 75)).toBe(false);
    expect(world(80).run.plan.kind).toBe('miniBoss');
    expect(world(90).run.plan.kind).toBe('endlessBoss');
    expect(world(81).run.plan.kind).toBe('normal');
  });

  it('have a threat for every boss with every skill', () => {
    const all = survivalMiniBosses(config());
    expect(all).toHaveLength(Object.values(config().miniBosses.skills).flat().length);
    for (const mini of all) expect(mini.threat, `${mini.boss} ${mini.skill}`).toBeGreaterThan(0);
  });

  it('rates the best skill of a boss with a big hull above that of one with a small hull', () => {
    const most = (boss: string): number => Math.max(...survivalMiniBosses(config()).filter((m) => m.boss === boss).map((m) => m.threat));
    for (const big of ['theMachine', 'biohazardTitan', 'cosmicHorror']) expect(most(big), big).toBeGreaterThan(most('meteorCommander'));
  });

  it('refuse data without the threat of a skill', () => {
    const broken = structuredClone(bundledRawConfig()) as RawConfig & { miniBosses: { survival: { threat: Record<string, Record<string, number>> } } };
    broken.miniBosses.survival.threat['theMachine'] = { laserGrid: 5 };
    expect(() => buildConfig(broken)).toThrow(/threats of theMachine/);
  });

  it.each([80, 95, 140, 185, 230])('bring stronger groups to a better player on level %i', (level) => {
    expect(average(level, 0.9)).toBeGreaterThan(average(level, 0.5));
    expect(average(level, 0.5)).toBeGreaterThan(average(level, 0.1));
  });

  it('never bring more than the level allows, nor the same boss with the same skill twice', () => {
    for (const { fromLevel, max } of survival.counts) {
      expect(mostMiniBosses(config(), fromLevel)).toBe(max);
      for (let seed = 1; seed <= 30; seed++) {
        const group = chooseMiniBosses(config(), new Rng(seed), fromLevel, seed / 30);
        expect(group.length).toBeLessThanOrEqual(max);
        expect(new Set(group.map((m) => m.boss + m.skill)).size).toBe(group.length);
      }
    }
  });
});

describe('the fight with mini bosses of Survival', () => {
  it('puts the planned ones on the field, each with its skill', () => {
    const w = fight(world(230));
    expect(w.bosses.map((b) => b.skill)).toEqual(w.run.plan.skills);
    expect(w.bosses.map((b) => b.def.id)).toEqual(w.run.plan.bosses);
    expect(w.run.plan.mission).toEqual({ id: 'bosses', goal: w.bosses.length });
    expect(w.target === null).toBe(w.bosses.length < 2);
  });

  it('gives a mini boss fewer bombs than a big one, but enough for a fight', () => {
    const w = fight(world(80));
    const [mini] = w.bosses;
    if (mini === undefined) throw new Error('No mini boss');
    const bombs = Math.ceil(mini.maxHp / bossDamageAmount(w, mini, 'bomb'));
    // Three bombs come every 5 s (spec 11.5): this many take at least 20 s.
    expect(bombs).toBeGreaterThanOrEqual(12);
    expect(bombs).toBeLessThan(1 / config().endless.azureBombBossShare);
  });

  it('hurts a mini boss with the StarBlaster and the beam, without any bomb', () => {
    for (const weapon of [{ fireHeld: true }, { beamHeld: true }]) {
      const w = fight(world(80));
      const [mini] = w.bosses;
      if (mini === undefined) throw new Error('No mini boss');
      // A new ship has no beam yet. The ship stays below the boss, which flies on.
      w.run.arsenal.alienLaser = true;
      run(w, 3, () => {
        w.player.pos = { x: mini.pos.x, y: mini.pos.y + mini.def.size / 2 + 60 };
        w.player.facing = -Math.PI / 2;
        return { ...NO_INPUT, ...weapon };
      });
      expect(mini.hp).toBeLessThan(mini.maxHp);
    }
  });

  it('lets at most half of them use their skills at once', () => {
    const w = Array.from({ length: 30 }, (_, seed) => world(230, seed + 1)).find((x) => x.run.plan.bosses.length >= 3);
    if (w === undefined) throw new Error('No group of three');
    fight(w);
    let busiest = 0;
    runUntil(w, (x) => {
      busiest = Math.max(busiest, x.bosses.filter((b) => b.running !== null).length);
      return x.time > 60;
    }, 90);
    expect(busiest).toBeGreaterThan(0);
    expect(busiest).toBeLessThanOrEqual(Math.ceil(w.run.plan.bosses.length / 2));
  });

  it('keeps using its only skill for as long as it lives', () => {
    const w = fight(world(80));
    const starts: number[] = [];
    w.events.on('boss:attack', () => starts.push(w.time));
    const from = w.time;
    runUntil(w, (x) => x.time > from + 60, 70);
    const gaps = starts.map((at, i) => at - (starts[i - 1] ?? from));
    expect(starts.length).toBeGreaterThanOrEqual(6);
    expect(Math.max(...gaps, w.time - (starts.at(-1) ?? from))).toBeLessThan(12);
  });

  it('goes on to the next level with a reward, without a perk or a big victory', () => {
    const w = fight(world(80));
    const before = w.run.bossesDefeated;
    for (const boss of w.bosses) boss.hp = 0;
    runUntil(w, (x) => x.run.level === 81 && x.flow.phase === 'active', 20);
    expect(w.run.perkOffer).toBeNull();
    expect(w.run.bossesDefeated).toBe(before);
    expect(headStartAfter(w, 80)).toEqual(survivalReward(config(), 80));
    expect(headStartAfter(w, 81)).toBeNull();
  });

  it('gives each reward in turn', () => {
    const given = levels.map((level) => survivalReward(config(), level));
    for (const reward of survival.rewards) expect(given).toContainEqual(reward);
  });

  it('is loaded as a mini boss level again', () => {
    const w = world(85);
    const loaded = restoreRun(config(), captureRun(w), { seed: 3, options: w.options, hangar: w.run.hangar });
    expect(loaded.run.plan.kind).toBe('miniBoss');
  });

  it('shows the AI which one can be hurt', () => {
    const w = Array.from({ length: 30 }, (_, seed) => world(95, seed + 1)).find((x) => x.run.plan.bosses.length === 2);
    if (w === undefined) throw new Error('No pair');
    fight(w);
    const health = extractWorldObservation(w).entities.filter((row) => row[4] === 1 && (row[6] ?? 0) > 1).map((row) => row[6]);
    expect(health.sort()).toEqual([2, 3]);
  });

  it('allows the score of their level', () => {
    const facts = { mode: 'endless', bosses: 5, durationS: 0, victory: false } as const;
    const step = (level: number): number => maxScore({ ...facts, level }) - maxScore({ ...facts, level: level - 1 });
    expect(step(80) - step(79)).toBeGreaterThan(Math.max(...survivalMiniBosses(config()).map((m) => m.threat)) * survival.pointsPerThreat);
  });

  it('names a mixed group and the reward in both languages', () => {
    const w = world(80);
    w.run.plan = { ...w.run.plan, bosses: ['theMachine', 'theMachine', 'skullReaper'], skills: ['laserGrid', 'missileBarrage', 'deathSpiral'] };
    setLocale('en');
    expect(bossNames(w)).toBe('Mini bosses: 3');
    expect(miniBossReward(w)).toMatch(/^Next level: /);
    setLocale('hr');
    expect(bossNames(w)).toBe('Mini bossovi: 3');
    setLocale('en');
  });
});
