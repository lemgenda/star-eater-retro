/** Endless missions (spec 13.2): goals, drawing, progress, waves and boss counts. */
import { describe, expect, it } from 'vitest';
import { BOSS_IDS } from '../../js/modules/config/schemas.ts';
import { FIELD_MISSION_IDS, type FieldMissionId } from '../../js/modules/config/endless-schema.ts';
import { Rng } from '../../js/modules/core/rng.ts';
import { killEnemy } from '../../js/modules/combat/damage.ts';
import { surviveLeft, missionCleared, missionDone } from '../../js/modules/endless/mission-flow.ts';
import { goalAt, missionChoice } from '../../js/modules/endless/missions.ts';
import { advanceLevel, startLevel } from '../../js/modules/progression/level-flow.ts';
import { campaignEnd, mostBosses, planLevel } from '../../js/modules/progression/level-planner.ts';
import { captureRun, restoreRun, runSnapshotSchema } from '../../js/modules/saves/run-snapshot.ts';
import type { Mission, World } from '../../js/modules/world/types.ts';
import { emptyProgress } from '../../shared/progress-contract.ts';
import { maxScore } from '../../shared/score-bounds.ts';
import { config, newWorld, run, runUntil } from '../helpers/world.ts';

const cfg = config();
const rules = cfg.endless.missions;
const FIRST = campaignEnd(cfg) + 1;
const NO_HANGAR = { counters: emptyProgress().hangar.counters, badges: [], magazineCapacity: 0, energyCapacity: 0, ship: emptyProgress().hangar.ship };

const planOf = (level: number, id: FieldMissionId) => planLevel(cfg, level, new Rng(1), { keep: { id, target: null } });

/** An Endless world in play on a field level with `id`; the player cannot be hurt. */
function missionWorld(id: FieldMissionId, level = FIRST): World {
  const w = newWorld({ mode: 'endless', startLevel: level, invincible: true });
  w.run.plan = planOf(level, id);
  startLevel(w);
  runUntil(w, (x) => x.flow.phase === 'active' && x.enemies.length > 0, 10);
  return w;
}

const mission = (w: World): Mission => {
  const m = w.run.plan.mission;
  if (m === null) throw new Error('no mission');
  return m;
};

const slay = (w: World): void => {
  for (const e of w.enemies) if (!e.dead) killEnemy(w, e, 'starBlaster');
};

describe('mission goals', () => {
  it('grow with the level and never stop growing', () => {
    const at = (level: number): number[] =>
      [rules.killAll, rules.hunt, rules.survive, rules.waves, rules.waveSize].map((g) => goalAt(g, level - campaignEnd(cfg)));
    expect(at(76)).toEqual([16, 6, 60, 3, 6]);
    expect(at(100)).toEqual([28, 10, 70, 3, 8]);
    expect(at(150)).toEqual([52, 18, 95, 5, 13]);
    expect(at(200)).toEqual([78, 26, 120, 7, 18]);
    for (const [i, goal] of at(5000).entries()) expect(goal).toBeGreaterThan(at(1000)[i] ?? Infinity);
  });

  it('starts Endless with "Kill \'em all" and never repeats a mission', () => {
    for (let seed = 1; seed <= 20; seed++) {
      expect(planLevel(cfg, FIRST, new Rng(seed)).mission?.id).toBe('killAll');
      for (const avoid of FIELD_MISSION_IDS) expect(planLevel(cfg, FIRST + 1, new Rng(seed), { avoid }).mission?.id).not.toBe(avoid);
    }
    const drawn = new Set(Array.from({ length: 60 }, (_, seed) => planLevel(cfg, FIRST + 1, new Rng(seed)).mission?.id));
    expect(drawn).toEqual(new Set(FIELD_MISSION_IDS));
  });

  it('passes the mission of the last level on when the run advances', () => {
    const w = newWorld({ mode: 'endless', startLevel: FIRST });
    for (let i = 0; i < 12; i++) {
      const before = mission(w).id;
      advanceLevel(w);
      expect(mission(w).id).not.toBe(before);
    }
  });

  it('has none in the campaign', () => {
    expect(newWorld().run.plan.mission).toBeNull();
  });
});

describe('field missions', () => {
  it('"Kill \'em all" counts every kill and ends at the goal', () => {
    const w = missionWorld('killAll');
    slay(w);
    expect(missionDone(w)).toBe(w.run.progress);
    expect(missionDone(w)).toBeGreaterThan(0);
    w.run.progress = 15;
    expect(missionCleared(w)).toBe(false);
    w.run.progress = 16;
    run(w, 0.1);
    expect(w.flow.phase).not.toBe('active');
  });

  it('"Hunt \'em down" counts only the target, which is always on the field', () => {
    const w = missionWorld('hunt');
    const m = mission(w);
    if (m.id !== 'hunt') throw new Error('not a hunt');
    expect(w.run.plan.population.find((p) => p.type === m.target)?.count).toBeGreaterThan(0);
    run(w, 3);
    const targets = w.enemies.filter((e) => !e.dead && e.def.id === m.target).length;
    expect(targets).toBeGreaterThan(0);
    slay(w);
    expect(missionDone(w)).toBe(Math.min(m.goal, targets));
  });

  it('"Stayin\' alive" ends when the time is over, whatever was destroyed', () => {
    const w = missionWorld('survive');
    w.run.progress = 500;
    expect(missionCleared(w)).toBe(false);
    expect(surviveLeft(w)).toBeGreaterThan(59);
    w.run.sectorTime = 59.5;
    expect(missionCleared(w)).toBe(false);
    w.run.sectorTime = 60;
    expect(missionCleared(w)).toBe(true);
  });

  it('has no time limit besides', () => {
    const w = missionWorld('killAll');
    w.run.sectorTime = 600;
    expect(missionCleared(w)).toBe(false);
  });
});

describe('"Keep \'em coming"', () => {
  /** Let the whole wave enter, then destroy it. */
  function beatWave(w: World): void {
    const done = w.run.progress;
    runUntil(w, (x) => {
      slay(x);
      return x.run.progress > done;
    }, 30);
  }

  it('sends the next wave 15 s after the last one fell, with supplies in between', () => {
    const w = missionWorld('waves');
    const seen: string[] = [];
    w.events.on('wave:cleared', (e) => seen.push(`cleared ${e.wave}/${e.goal} ${e.seconds}`));
    w.events.on('wave:started', (e) => seen.push(`started ${e.wave}`));
    w.run.arsenal.bullets = 0;
    beatWave(w);
    expect(w.run.progress).toBe(1);
    expect(w.run.recharge).toBeCloseTo(15, 0);
    expect(w.collectables.some((c) => c.kind === 'bulletPack')).toBe(true);
    run(w, 14);
    expect(w.enemies.filter((e) => !e.dead)).toHaveLength(0);
    run(w, 4);
    expect(w.enemies.length + w.director.queue.length).toBe(6);
    expect(seen).toEqual(['cleared 1/3 15', 'started 2']);
  });

  it('ends with the last wave, without another pause', () => {
    const w = missionWorld('waves');
    w.run.progress = 2;
    beatWave(w);
    expect(w.run.progress).toBe(3);
    expect(w.run.recharge).toBe(0);
    run(w, 0.1);
    expect(w.flow.phase).not.toBe('active');
  });

  it('keeps at most 16 enemies on the field, however large the wave', () => {
    const w = missionWorld('waves', 301);
    expect(w.run.plan.population.reduce((sum, p) => sum + p.count, 0)).toBeGreaterThan(16);
    for (let i = 0; i < 20; i++) {
      run(w, 0.5);
      expect(w.enemies.filter((e) => !e.dead).length).toBeLessThanOrEqual(16);
    }
    expect(w.director.queue.length).toBeGreaterThan(0);
  });
});

describe('"Who\'s the boss"', () => {
  it('raises the most bosses to five, never two of a kind', () => {
    expect([90, 105, 120, 165, 210, 255, 900].map((l) => mostBosses(cfg, l))).toEqual([1, 1, 2, 3, 4, 5, 5]);
    const counts = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const plan = planLevel(cfg, 255, new Rng(seed));
      counts.add(plan.bosses.length);
      expect(new Set(plan.bosses).size).toBe(plan.bosses.length);
      expect(plan.mission).toEqual({ id: 'bosses', goal: plan.bosses.length });
    }
    expect([...counts].sort()).toEqual([1, 2, 3, 4, 5]);
  });

  it('counts and pays each boss when it falls, and ends after the last', () => {
    const w = newWorld({ mode: 'endless', startLevel: 255, invincible: true });
    w.run.plan = { ...w.run.plan, bosses: [...BOSS_IDS], mission: { id: 'bosses', goal: BOSS_IDS.length } };
    startLevel(w);
    const fallen: boolean[] = [];
    w.events.on('boss:defeated', (e) => fallen.push(e.last));
    runUntil(w, (x) => x.flow.phase === 'bossFight', 20);
    expect(w.bosses).toHaveLength(5);
    expect(missionDone(w)).toBe(0);
    for (let i = 1; i <= 5; i++) {
      const score = w.run.score;
      const boss = w.bosses.find((b) => !b.defeated);
      if (boss === undefined) throw new Error('no boss left');
      boss.hp = 0;
      run(w, 0.1);
      expect(missionDone(w)).toBe(i);
      expect(w.run.score).toBeGreaterThanOrEqual(score + boss.def.score);
      expect(w.flow.phase).toBe(i < 5 ? 'bossFight' : 'bossDefeat');
    }
    expect(fallen).toEqual([false, false, false, false, true]);
  });

  it('keeps the best possible boss score inside the score limit', () => {
    const facts = (level: number) => ({ mode: 'endless', level, victory: false, bosses: 5, durationS: 0 }) as const;
    const most = Math.max(...cfg.bossOrder.map((b) => b.score)) * (1 + cfg.rules.scoring.bossNoHitShare) * 5;
    expect(maxScore(facts(255)) - maxScore(facts(254))).toBeGreaterThanOrEqual(most);
  });
});

describe('a saved run', () => {
  const again = (w: World): World =>
    restoreRun(cfg, runSnapshotSchema.parse(JSON.parse(JSON.stringify(captureRun(w)))), {
      seed: 99,
      options: { disableInversion: false },
      hangar: NO_HANGAR,
    });

  it('plays the same mission with the same target', () => {
    const w = newWorld({ mode: 'endless', startLevel: 140 });
    w.run.plan = planOf(140, 'hunt');
    const restored = again(w);
    expect(restored.run.plan.mission).toEqual(w.run.plan.mission);
    expect(missionChoice(restored.run.plan.mission)).toEqual(missionChoice(w.run.plan.mission));
    startLevel(restored);
    expect(restored.run.recharge).toBe(0);
  });

  it('from before missions existed still loads and gets one', () => {
    const w = newWorld({ mode: 'endless', startLevel: 140 });
    const before = Object.entries(captureRun(w)).filter(([key]) => key !== 'mission');
    const restored = restoreRun(cfg, runSnapshotSchema.parse(Object.fromEntries(before)), { seed: 3, options: { disableInversion: false }, hangar: NO_HANGAR });
    expect(restored.run.plan.mission).not.toBeNull();
  });
});
