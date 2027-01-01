/** Mini bosses of the campaign (spec 11.6): skills, the target mark, rewards and saves. */
import { describe, expect, it } from 'vitest';
import { bombTarget } from '../../js/modules/bosses/boss-target.ts';
import { damageBoss } from '../../js/modules/combat/damage.ts';
import { distance } from '../../js/modules/core/vec2.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { EMPTY_HANGAR } from '../../js/modules/mastery/mastery-tracker.ts';
import { campaignMiniBoss } from '../../js/modules/progression/level-planner.ts';
import { captureRun, restoreRun, runSnapshotSchema } from '../../js/modules/saves/run-snapshot.ts';
import type { BossState, World } from '../../js/modules/world/types.ts';
import { checkRun, maxScore } from '../../shared/score-bounds.ts';
import { botInput } from '../../tooling/bot-pilot.ts';
import { config, newWorld, run, runUntil } from '../helpers/world.ts';

const cfg = config();
const LEVELS = cfg.miniBosses.levels.map((m) => m.level);
const PAIRS = cfg.miniBosses.levels.filter((m) => m.count === 2).map((m) => m.level);
const fighting = (world: World): boolean => world.flow.phase === 'bossFight';
const playing = (world: World): boolean => world.flow.phase === 'active';

function fight(level: number, seed = 1): World {
  const world = newWorld({ startLevel: level, seed, invincible: true });
  runUntil(world, fighting, 10);
  return world;
}

/** The start of play on the level after a beaten mini boss. */
function after(level: number): World {
  const world = newWorld({ startLevel: level + 1 });
  runUntil(world, playing, 10);
  return world;
}

function skillsOf(world: World): readonly string[] {
  return world.bosses.map((b) => b.skill ?? 'none');
}

function pairOf(world: World): readonly [BossState, BossState] {
  const [a, b] = world.bosses;
  if (a === undefined || b === undefined) throw new Error('no pair');
  return [a, b];
}

describe('mini bosses', () => {
  it('are smaller, have one skill, no weak moment and take the planned number of bombs', () => {
    for (const rule of cfg.miniBosses.levels) {
      const world = newWorld({ startLevel: rule.level });
      const big = bossDef(cfg, rule.boss);
      expect(world.bosses).toHaveLength(rule.count);
      for (const boss of world.bosses) {
        expect(boss.def.size).toBeCloseTo(big.size * cfg.miniBosses.size);
        expect(boss.hp / big.bombDamage).toBe(rule.hits);
        expect(boss.def.vulnerability).toEqual([]);
        expect(new Set(boss.def.phases.flatMap((p) => p.attacks.map((a) => a.attack)))).toEqual(new Set([boss.skill]));
      }
    }
  });

  it('never repeat a skill inside an act, whatever the seed', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const world = newWorld({ startLevel: 7, seed, warp: true });
      const first = skillsOf(world);
      world.run.level = 10;
      world.flow.phase = 'clear';
      world.flow.timer = 0;
      run(world, 0.1);
      expect(world.run.level).toBe(11);
      expect(new Set([...first, ...skillsOf(world)]).size).toBe(3);
    }
  });

  it('have no phases and no last stand', () => {
    const world = fight(7);
    const seen: string[] = [];
    world.events.on('boss:phase', () => seen.push('phase'));
    world.events.on('boss:critical', () => seen.push('critical'));
    const [boss] = world.bosses;
    if (boss === undefined) throw new Error('no boss');
    boss.hp = 1;
    run(world, 1);
    expect(seen).toEqual([]);
    expect(boss.phase).toBe(1);
  });

  it.each(PAIRS)('take turns with their skills on level %i', (level) => {
    const world = fight(level, 5);
    const starts: number[] = [];
    world.events.on('boss:attack', () => starts.push(world.time));
    let together = 0;
    runUntil(world, (w) => {
      if (w.bosses.filter((b) => b.running !== null).length > 1) together += 1;
      return false;
    }, 40);
    expect(starts.length).toBeGreaterThan(3);
    expect(together).toBe(0);
    const gaps = starts.slice(1).map((time, i) => time - (starts[i] ?? 0));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(cfg.miniBosses.attackGap - 0.05);
  });

  it.each(PAIRS)('fly around each other on level %i', (level) => {
    const world = fight(level, 3);
    let nearest = Infinity;
    runUntil(world, (w) => {
      const [a, b] = pairOf(w);
      nearest = Math.min(nearest, distance(a.pos, b.pos) / a.def.size);
      return false;
    }, 60);
    expect(nearest).toBeGreaterThan(1);
  });

  it('never stand on the same place', () => {
    const world = fight(71, 3);
    let clash = 0;
    runUntil(world, (w) => {
      const [a, b] = pairOf(w);
      if (a.move.anchor === b.move.anchor) clash += 1;
      return false;
    }, 60);
    expect(clash).toBe(0);
  });
});

describe('the target mark', () => {
  it('lets damage reach only the marked one', () => {
    const world = fight(11);
    const pair = pairOf(world);
    const marked = pair.find((b) => b.id === world.target?.boss);
    const other = pair.find((b) => b !== marked);
    if (marked === undefined || other === undefined) throw new Error('no mark');
    expect(bombTarget(world)).toBe(marked);
    expect(damageBoss(world, other, 'ionPulse')).toBe(0);
    expect(other.hp).toBe(other.maxHp);
    expect(damageBoss(world, marked, 'bomb')).toBeGreaterThan(0);
  });

  it('is drawn every ten seconds, may stay, and is known a second before', () => {
    const world = fight(11, 9);
    const { every, warning } = cfg.miniBosses.target;
    const marks: number[] = [];
    let foretold: number | null = null;
    world.events.on('boss:targeted', (e) => {
      expect(e.id).toBe(foretold);
      marks.push(e.id);
    });
    runUntil(world, (w) => {
      if (w.target?.next !== null && w.target?.next !== undefined) {
        foretold = w.target.next;
        expect(w.target.timer).toBeLessThanOrEqual(warning);
      }
      return false;
    }, every * 12 + 1);
    expect(marks).toHaveLength(12);
    expect(new Set(marks).size).toBe(2);
    expect(marks.some((id, i) => i > 0 && id === marks[i - 1])).toBe(true);
  });

  it('stays on the last one, and a single mini boss needs none', () => {
    const world = fight(11);
    const [a, b] = pairOf(world);
    a.hp = 0;
    run(world, 0.2);
    expect(world.target).toMatchObject({ boss: b.id, next: null });
    expect(world.flow.phase).toBe('bossFight');
    expect(fight(7).target).toBeNull();
  });
});

describe('rewards of mini bosses', () => {
  it('start the next level with Star Power after level 7', () => {
    expect(after(7).player.starPower).toBeGreaterThan(9.9);
  });

  it('bring two Purple Stars after level 11, the second fifteen seconds later', () => {
    const world = newWorld({ startLevel: 12, invincible: true });
    const times: number[] = [];
    world.events.on('collectable:spawned', (e) => {
      if (e.kind === 'purpleStar') times.push(world.time);
    });
    runUntil(world, playing, 10);
    const start = world.time;
    run(world, 16);
    expect(times).toHaveLength(2);
    expect(times[0]).toBeCloseTo(start, 0);
    expect((times[1] ?? 0) - start).toBeCloseTo(15, 0);
  });

  it('lend the next power for one level only', () => {
    for (const [level, power] of [[26, 'shield'], [41, 'ionPulse'], [56, 'extendedPower']] as const) {
      const world = after(level);
      expect(world.run.unlocks.has(power)).toBe(true);
      if (power !== 'extendedPower') expect(world.powers[power].status).toBe('ready');
      world.run.progress = 999;
      runUntil(world, (w) => w.run.level > level + 1, 10);
      expect(world.run.unlocks.has(power)).toBe(false);
      if (power !== 'extendedPower') expect(world.powers[power].status).toBe('locked');
    }
  });

  it('fill the magazine after level 66 and give no Red Rocket, reward or boss victory by themselves', () => {
    const world = after(66);
    expect(world.run.arsenal.blaster).toBe(true);
    expect(world.run.arsenal.bullets).toBe(world.run.arsenal.capacity);
    const beaten = fight(7);
    const [boss] = beaten.bosses;
    if (boss === undefined) throw new Error('no boss');
    boss.hp = 0;
    runUntil(beaten, (w) => w.flow.phase === 'bossDefeat', 1);
    expect(beaten.collectables.filter((c) => c.kind === 'redRocket')).toEqual([]);
    expect(beaten.run.bossesDefeated).toBe(0);
    expect(beaten.run.unlocks.size).toBe(0);
    runUntil(beaten, (w) => w.run.level === 8, 10);
    expect(beaten.run.level).toBe(8);
  });
});

describe('saves and scores', () => {
  const load = (world: World): World => {
    const snapshot = runSnapshotSchema.parse(JSON.parse(JSON.stringify(captureRun(world))));
    return restoreRun(cfg, snapshot, { seed: 77, options: { disableInversion: false }, hangar: EMPTY_HANGAR });
  };

  it('keep the skills of a level, and the reward of the one before', () => {
    const world = newWorld({ startLevel: 11, seed: 4 });
    expect(skillsOf(load(world))).toEqual(skillsOf(world));
    const lent = load(newWorld({ startLevel: 27 }));
    expect(lent.run.unlocks.has('shield')).toBe(false);
    runUntil(lent, playing, 10);
    expect(lent.run.unlocks.has('shield')).toBe(true);
  });

  it('stay inside the score bounds of the leaderboard', () => {
    const facts = { mode: 'campaign', level: 12, bosses: 0, durationS: 300, victory: false } as const;
    expect(checkRun(facts, 1500)).toBeNull();
    expect(maxScore(facts)).toBeGreaterThan(maxScore({ ...facts, level: 11 }));
  });
});

describe('mini bosses played by the bot', () => {
  it.each(LEVELS)('level %i is beaten in most of five flights, and its skill is used', (level) => {
    let won = 0;
    for (let flight = 0; flight < 5; flight++) {
      const world = newWorld({ seed: 3000 + level + flight * 100, startLevel: level });
      world.player.lives = world.config.rules.player.maxLives;
      const used = new Set<string>();
      world.events.on('boss:attack', (e) => used.add(e.attack));
      const skills = skillsOf(world);
      runUntil(world, (w) => w.run.level > level || w.player.lives <= 0, 240, botInput);
      if (world.run.level === level + 1) won += 1;
      expect([...used].sort()).toEqual([...skills].sort());
      expect(campaignMiniBoss(cfg, level)?.count).toBe(skills.length);
    }
    expect(won).toBeGreaterThanOrEqual(3);
  }, 30_000);
});
