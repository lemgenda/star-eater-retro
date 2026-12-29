import { describe, expect, it } from 'vitest';
import { Rng } from '../../js/modules/core/rng.ts';
import {
  bossForLevel,
  campaignEnd,
  campaignMiniBoss,
  endlessScaling,
  isEndlessBossLevel,
  mixedWeight,
  planLevel,
  populationSize,
} from '../../js/modules/progression/level-planner.ts';
import {
  addScore,
  breakCombo,
  levelClearBonus,
  registerComboPickup,
  updateCombo,
} from '../../js/modules/progression/scoring.ts';
import {
  advanceLevel,
  canContinue,
  continueFromCheckpoint,
  enterEndless,
} from '../../js/modules/progression/level-flow.ts';
import { config, newWorld } from '../helpers/world.ts';

describe('level planner', () => {
  const cfg = config();

  it('places the five campaign bosses every 15 levels', () => {
    expect([15, 30, 45, 60, 75].map((l) => bossForLevel(cfg, l))).toEqual([
      'meteorCommander',
      'skullReaper',
      'theMachine',
      'biohazardTitan',
      'cosmicHorror',
    ]);
    expect(bossForLevel(cfg, 14)).toBeNull();
    expect(campaignEnd(cfg)).toBe(75);
  });

  it('plans every campaign level 1 to 75', () => {
    const rng = new Rng(5);
    for (let level = 1; level <= 75; level++) {
      const plan = planLevel(cfg, level, rng);
      expect(plan.level).toBe(level);
      if (level % 15 === 0) {
        expect(plan.kind).toBe('boss');
        expect(plan.bosses).toHaveLength(1);
      } else if (campaignMiniBoss(cfg, level) !== null) {
        expect(plan.kind).toBe('miniBoss');
        expect(populationSize(plan)).toBe(0);
      } else {
        expect(plan.kind).toBe('normal');
        expect(populationSize(plan)).toBeGreaterThan(0);
        expect(plan.attackTokens).toBeGreaterThan(0);
      }
    }
  });

  it('keeps the new type at least 70 percent of a showcase tier', () => {
    const plan = planLevel(cfg, 21, new Rng(1));
    const fresh = plan.population.find((p) => p.type === 'shooter.silver')?.count ?? 0;
    expect(fresh / populationSize(plan)).toBeGreaterThanOrEqual(0.7);
  });

  it('fills the rest from the four types introduced just before', () => {
    const allowed = ['shooter.teal', 'beamShooter.teal', 'destroyer.teal', 'rammer.silver', 'shooter.silver'];
    for (let seed = 1; seed <= 20; seed++) {
      for (const p of planLevel(cfg, 21, new Rng(seed)).population) expect(allowed).toContain(p.type);
    }
    expect(planLevel(cfg, 3, new Rng(1)).population).toEqual([{ type: 'rammer.teal', count: 10 }]);
  });

  it('introduces one family per showcase tier in colour acts', () => {
    expect([1, 4, 8, 12].map((l) => cfg.progression.tiers.find((t) => t.levels[0] === l)?.newType)).toEqual([
      'rammer.teal',
      'shooter.teal',
      'beamShooter.teal',
      'destroyer.teal',
    ]);
    expect(cfg.progression.tiers.map((t) => t.newType)).toEqual(cfg.enemiesByIndex.map((e) => e.id));
  });

  it('weights the mixed band from early types toward late types', () => {
    expect(mixedWeight(61, 5, 5, 16, 61, 74)).toBeGreaterThan(mixedWeight(61, 16, 5, 16, 61, 74));
    expect(mixedWeight(74, 16, 5, 16, 61, 74)).toBeGreaterThan(mixedWeight(74, 5, 5, 16, 61, 74));
  });

  it('is deterministic for a seed', () => {
    expect(planLevel(cfg, 68, new Rng(3))).toEqual(planLevel(cfg, 68, new Rng(3)));
  });

  it('scales Endless within the caps', () => {
    const late = endlessScaling(cfg, 1000);
    expect(late.speed).toBe(cfg.progression.endless.speedCap);
    expect(late.cooldown).toBe(cfg.progression.endless.cooldownFloor);
    expect(endlessScaling(cfg, 76).points).toBeGreaterThan(1);
  });

  it('puts Endless big bosses every 15 levels from 90', () => {
    expect(isEndlessBossLevel(cfg, 90)).toBe(true);
    expect(isEndlessBossLevel(cfg, 105)).toBe(true);
    expect(isEndlessBossLevel(cfg, 91)).toBe(false);
    expect(isEndlessBossLevel(cfg, 75)).toBe(false);
    const plan = planLevel(cfg, 90, new Rng(1));
    expect(plan.kind).toBe('endlessBoss');
    expect(plan.bosses).toEqual(['meteorCommander']);
  });

  it('caps Endless population', () => {
    const plan = planLevel(cfg, 500, new Rng(2));
    expect(populationSize(plan)).toBe(cfg.progression.endless.populationCap);
  });
});

describe('scoring and combo', () => {
  it('tracks best score and emits changes', () => {
    const w = newWorld();
    addScore(w, 10);
    addScore(w, -4);
    expect(w.run.score).toBe(6);
    expect(w.run.bestScore).toBe(10);
  });

  it('pays a combo bonus from the threshold and breaks on timeout', () => {
    const w = newWorld();
    const bonuses = Array.from({ length: 6 }, () => registerComboPickup(w));
    const { comboThreshold, comboMultiplier } = w.config.rules.scoring;
    expect(bonuses.slice(0, comboThreshold - 1).every((b) => b === 0)).toBe(true);
    expect(bonuses[comboThreshold - 1]).toBe(comboThreshold * comboMultiplier);
    updateCombo(w, w.config.rules.combo.window + 0.01);
    expect(w.run.combo).toBe(0);
    registerComboPickup(w);
    breakCombo(w);
    expect(w.run.combo).toBe(0);
  });

  it('scales the level clear bonus with level and no-hit', () => {
    const w = newWorld();
    expect(levelClearBonus(w, 4, false)).toBe(40);
    expect(levelClearBonus(w, 4, true)).toBe(60);
  });
});

describe('level flow and checkpoints', () => {
  it('starts a campaign run at level 1 with 3 lives', () => {
    const w = newWorld();
    expect(w.run.level).toBe(1);
    expect(w.player.lives).toBe(3);
    expect(w.flow.phase).toBe('intro');
  });

  it('gives Assist mode two extra lives', () => {
    expect(newWorld({ assist: true }).player.lives).toBe(5);
  });

  it('never allows a campaign continue', () => {
    const w = newWorld();
    expect(canContinue(w)).toBe(false);
    expect(() => {
      continueFromCheckpoint(w);
    }).toThrow();
  });

  it('enters Endless with every power-up and a level 76 checkpoint', () => {
    const w = newWorld({ startLevel: 75 });
    enterEndless(w);
    expect(w.run.mode).toBe('endless');
    expect(w.run.level).toBe(76);
    expect(w.run.checkpoint?.level).toBe(76);
    for (const id of ['radar', 'shield', 'ionPulse', 'extendedPower', 'endless'] as const) {
      expect(w.run.unlocks.has(id)).toBe(true);
    }
    expect(canContinue(w)).toBe(true);
  });

  it('sets a checkpoint after a cleared big boss level and continues from it', () => {
    const w = newWorld({ mode: 'endless', startLevel: 90 });
    addScore(w, 5000);
    advanceLevel(w);
    expect(w.run.level).toBe(91);
    expect(w.run.checkpoint).toEqual({ level: 91, score: 5000 });
    advanceLevel(w);
    addScore(w, 2000);
    w.player.lives = 0;
    if (w.player.health !== null) w.player.health.hull = 0;
    continueFromCheckpoint(w);
    expect(w.run.level).toBe(91);
    expect(w.run.score).toBe(5000);
    expect(w.run.bestScore).toBe(7000);
    expect(w.run.maxLevel).toBe(92);
    expect(w.run.continues).toBe(1);
    // Endless has no lives: a continue refits a full shield and hull (design 5.1).
    expect(w.player.lives).toBe(1);
    expect(w.player.health).toMatchObject({ shield: w.config.endless.shield.start, hull: 100 });
  });

  it('continues with a full magazine and a full energy cell', () => {
    const w = newWorld({ mode: 'endless' });
    const a = w.run.arsenal;
    a.bullets = 0;
    a.energy = 0;
    w.player.lives = 0;
    continueFromCheckpoint(w);
    expect(a.capacity).toBeGreaterThan(0);
    expect(a.bullets).toBe(a.capacity);
    expect(a.energy).toBe(a.energyCapacity);
  });
});
