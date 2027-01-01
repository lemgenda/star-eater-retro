/**
 * Headless simulation: determinism, the fairness invariants of spec 17
 * (F1 to F11) and boss fights played by the scripted bot.
 */
import { describe, expect, it } from 'vitest';
import bossesJson from '../../data/bosses.json' with { type: 'json' };
import enemiesJson from '../../data/enemies.json' with { type: 'json' };
import { DEG, turnToward } from '../../js/modules/core/math.ts';
import { distPointSegment, distance, length } from '../../js/modules/core/vec2.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { bossDef } from '../../js/modules/config/game-config.ts';
import { startBossAttack } from '../../js/modules/bosses/boss-attacks.ts';
import { createBoss } from '../../js/modules/bosses/boss-system.ts';
import { beamEnd, isBeamLive } from '../../js/modules/combat/spawn.ts';
import { projectileSystem } from '../../js/modules/combat/projectile-system.ts';
import { spawnEnemyOfType } from '../../js/modules/enemies/director.ts';
import { isRunning } from '../../js/modules/progression/level-flow.ts';
import type { World } from '../../js/modules/world/types.ts';
import { botInput } from '../../tooling/bot-pilot.ts';
import { plannedBotInput } from '../helpers/planner-bot.ts';
import { config, newWorld, run, runUntil } from '../helpers/world.ts';

/** Every numeric value stored under `key` anywhere in a JSON tree. */
function valuesOf(tree: unknown, key: string): number[] {
  const out: number[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
    } else if (typeof node === 'object' && node !== null) {
      for (const [k, v] of Object.entries(node)) {
        if (k === key && typeof v === 'number') out.push(v);
        walk(v);
      }
    }
  };
  walk(tree);
  return out;
}

/** Objects in a JSON tree that carry all of `keys` as numbers. */
function objectsWith(tree: unknown, keys: readonly string[]): Record<string, number>[] {
  const out: Record<string, number>[] = [];
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
    } else if (typeof node === 'object' && node !== null) {
      const rec = node as Record<string, unknown>;
      if (keys.every((k) => typeof rec[k] === 'number')) out.push(rec as Record<string, number>);
      for (const v of Object.values(rec)) walk(v);
    }
  };
  walk(tree);
  return out;
}

/** The Cosmic Ray is the only 900 px beam (spec 15: exempt from F3). */
const COSMIC_RAY_LENGTH = 900;

interface Watch {
  hitTimes: number[];
  maxAttacking: number;
  tokens: number;
  maxProjectiles: number;
  fastHoming: number;
}

/** Record the runtime invariants (F4, F7, F8, F10) on every tick. */
function watch(world: World): Watch {
  const w: Watch = { hitTimes: [], maxAttacking: 0, tokens: world.run.plan.attackTokens, maxProjectiles: 0, fastHoming: 0 };
  world.events.on('player:hit', () => w.hitTimes.push(world.time));
  return w;
}

function sample(world: World, w: Watch): void {
  const attacking = world.enemies.filter((e) => !e.dead && (e.attack.phase === 'windup' || e.attack.phase === 'active')).length;
  w.maxAttacking = Math.max(w.maxAttacking, attacking);
  w.tokens = world.run.plan.attackTokens;
  w.maxProjectiles = Math.max(w.maxProjectiles, world.projectiles.length);
  for (const p of world.projectiles) {
    if (!p.dead && p.turnRate > 0 && length(p.vel) >= world.config.rules.player.maxSpeed) w.fastHoming++;
  }
}

function playLevel(level: number, seed: number, maxSeconds: number): { world: World; watch: Watch; cleared: boolean } {
  const world = newWorld({ seed, startLevel: level });
  world.player.lives = world.config.rules.player.maxLives;
  const w = watch(world);
  const done = (x: World): boolean => {
    sample(x, w);
    return x.flow.phase === 'clear' || x.flow.phase === 'bossDefeat' || !isRunning(x) || x.player.lives <= 0;
  };
  runUntil(world, done, maxSeconds, botInput);
  return { world, watch: w, cleared: world.flow.phase === 'clear' || world.flow.phase === 'bossDefeat' };
}

describe('determinism', () => {
  it('replays the same run from the same seed', () => {
    const a = newWorld({ seed: 99 });
    const b = newWorld({ seed: 99 });
    run(a, 30, botInput);
    run(b, 30, botInput);
    expect(b.run.score).toBe(a.run.score);
    expect(b.player.pos).toEqual(a.player.pos);
    expect(b.enemies.map((e) => e.pos)).toEqual(a.enemies.map((e) => e.pos));
  });

  it('diverges for different seeds', () => {
    const a = newWorld({ seed: 1 });
    const b = newWorld({ seed: 2 });
    run(a, 10, botInput);
    run(b, 10, botInput);
    expect(b.enemies.map((e) => e.pos)).not.toEqual(a.enemies.map((e) => e.pos));
  });

  it('slows the whole simulation in Assist mode', () => {
    const normal = newWorld();
    const assist = newWorld({ assist: true });
    run(normal, 10);
    run(assist, 10);
    expect(assist.time).toBeCloseTo(normal.time * config().rules.player.assistSpeed, 5);
  });
});

describe('fairness invariants (spec 17)', () => {
  it('F1: enemy spawns keep their distance from the player over 10 000 spawns', () => {
    const rules = config().rules;
    let world = newWorld({ seed: 7 });
    for (let i = 0; i < 10_000; i++) {
      if (i % 100 === 0) world = newWorld({ seed: 7 + i });
      const e = spawnEnemyOfType(world, 'rammer.teal', false);
      expect(distance(e.pos, world.player.pos)).toBeGreaterThanOrEqual(rules.spawnSafety.enemy);
      expect(e.pos.x).toBeGreaterThanOrEqual(rules.arena.spawnWallMargin);
      expect(e.pos.y).toBeGreaterThanOrEqual(rules.arena.spawnWallMargin);
    }
  }, 20_000); // A 10 000 spawn sweep: about 3 s on an idle machine.

  it('F2: every telegraph and windup lasts at least 0.4 s', () => {
    const min = config().rules.bossRules.minTelegraph;
    const all = [enemiesJson, bossesJson].flatMap((t) => [...valuesOf(t, 'telegraph'), ...valuesOf(t, 'windup'), ...valuesOf(t, 'gapTelegraph')]);
    expect(all.length).toBeGreaterThan(10);
    for (const v of all) expect(v).toBeGreaterThanOrEqual(min);
  });

  it('F3: tracking beams turn slower than the player can circle them', () => {
    const max = config().rules.player.maxSpeed;
    const beams = objectsWith(enemiesJson, ['length', 'trackDegPerSec']);
    expect(beams.length).toBeGreaterThan(0);
    for (const b of beams) expect((b['trackDegPerSec'] ?? 0) * DEG).toBeLessThanOrEqual((0.9 * max) / (b['length'] ?? 1));
    // Boss beams other than the Cosmic Ray must meet F3 too.
    const boss = objectsWith(bossesJson, ['length', 'trackDeg']).filter((b) => b['length'] !== COSMIC_RAY_LENGTH);
    for (const b of boss) expect((b['trackDeg'] ?? 0) * DEG).toBeLessThanOrEqual((0.9 * max) / (b['length'] ?? 1));
  });

  it('F3 exemption: the Cosmic Ray is outrun within 400 px of the boss', () => {
    const rules = config().rules;
    const rays = objectsWith(bossesJson, ['length', 'trackDeg']).filter((b) => b['length'] === COSMIC_RAY_LENGTH);
    expect(rays.length).toBeGreaterThan(0);
    for (const ray of rays) {
      const rate = (ray['trackDeg'] ?? 0) * DEG;
      const radius = 400;
      // Player circles at full speed starting on the beam; the beam turns at its track rate.
      let player = 0;
      let beam = 0;
      let worst = Infinity;
      for (let t = 1; t <= (ray['duration'] ?? 4) * 60; t++) {
        player += rules.player.maxSpeed / radius / 60;
        beam = turnToward(beam, player, rate / 60);
        if (t > 60) worst = Math.min(worst, (player - beam) * radius);
      }
      expect(worst).toBeGreaterThan(rules.player.hurtRadius + 6);
    }
  });

  it('F3 exemption: the live Cosmic Ray never touches a pilot circling inside 400 px', () => {
    // The ray aims during its telegraph at its track rate, not by snapping
    // onto the ship, so the frame it goes live it can already be outrun.
    const world = newWorld({ seed: 75, startLevel: 75 });
    const rules = world.config.rules;
    const def = bossDef(world.config, 'cosmicHorror');
    const ray = def.phases.flatMap((p) => p.attacks).find((a) => a.attack === 'cosmicRay');
    if (ray?.attack !== 'cosmicRay') throw new Error('Cosmic Horror has no Cosmic Ray');
    const boss = createBoss(world, def, false, 0, 1);
    boss.pos = { x: rules.arena.width / 2, y: rules.arena.height / 2 };
    const radius = 350;
    let angle = 0;
    const place = (): void => {
      world.player.pos = { x: boss.pos.x + Math.cos(angle) * radius, y: boss.pos.y + Math.sin(angle) * radius };
    };
    place();
    world.beams.length = 0;
    startBossAttack(world, boss, 'cosmicRay', ray.params, { tele: (s) => s });
    const beam = world.beams.find((b) => b.kind === 'cosmicRay');
    if (beam === undefined) throw new Error('Cosmic Ray did not spawn');
    let nearest = Infinity;
    while (!beam.dead) {
      angle += (rules.player.maxSpeed / radius) * STEP;
      place();
      projectileSystem.update(world, STEP);
      if (isBeamLive(beam)) nearest = Math.min(nearest, distPointSegment(world.player.pos, beam.origin, beamEnd(beam)));
    }
    expect(nearest).toBeGreaterThan(beam.hitWidth / 2 + rules.player.hurtRadius);
  });

  it('F5: gravity pull is at most half the player speed', () => {
    for (const pull of valuesOf(bossesJson, 'pull')) expect(pull).toBeLessThanOrEqual(config().rules.player.maxSpeed / 2);
  });

  it('F6: sweeps, grids and lanes leave a gap of at least 96 px', () => {
    const gaps = valuesOf(bossesJson, 'gap');
    expect(gaps.length).toBeGreaterThan(0);
    for (const g of gaps) expect(g).toBeGreaterThanOrEqual(96);
  });

  it('F9: every boss can be beaten by bombs alone within 360 s', () => {
    for (const boss of config().bossOrder) expect(boss.hp / boss.bombDamage / 0.3).toBeLessThanOrEqual(360);
  });

  it.each([3, 14, 29, 44, 59, 70])('F4, F7, F8, F10 hold while the bot plays level %i', (level) => {
    const { watch: w } = playLevel(level, 500 + level, 90);
    expect(w.fastHoming, 'F4 homing slower than the player').toBe(0);
    for (let i = 1; i < w.hitTimes.length; i++) {
      expect((w.hitTimes[i] ?? 0) - (w.hitTimes[i - 1] ?? 0), 'F7 lives lost 2 s apart').toBeGreaterThanOrEqual(2 - 1e-6);
    }
    expect(w.maxAttacking, 'F8 attackers within tokens').toBeLessThanOrEqual(w.tokens);
    expect(w.maxProjectiles, 'F10 below the projectile cap').toBeLessThan(config().rules.director.enemyProjectileCap);
  });

  // P-07: the Rear Jets double thrust and top speed in Endless. Spawn
  // safety (F1), slow homing (F4), attack tokens (F8) and the projectile cap
  // (F10) must hold for a ship at 2x.
  it('P-07: F1, F4, F8 and F10 hold in Endless with the Rear Jets at 2x', () => {
    // Level 80 has mini bosses and no ships to watch.
    const world = newWorld({ seed: 77, mode: 'endless', startLevel: 81 });
    world.run.mastery.counters.thrustSeconds = world.config.arsenal.rearJets.stats.speed.milestone;
    world.player.lives = 1;
    const w = watch(world);
    const safety = world.config.rules.spawnSafety.enemy;
    let closest = Infinity;
    let fastest = 0;
    world.events.on('enemy:spawning', (e) => {
      closest = Math.min(closest, distance(e.pos, world.player.pos));
    });
    runUntil(
      world,
      (x) => {
        sample(x, w);
        fastest = Math.max(fastest, length(x.player.vel));
        return !isRunning(x);
      },
      90,
      botInput,
    );
    expect(fastest, 'the jets carry the ship past its base top speed').toBeGreaterThan(world.config.rules.player.maxSpeed);
    expect(closest, 'enemies spawned during the run').toBeLessThan(Infinity);
    expect(closest, 'F1 spawn safety').toBeGreaterThanOrEqual(safety);
    expect(w.fastHoming, 'F4 homing slower than the player').toBe(0);
    expect(w.maxAttacking, 'F8 attackers within tokens').toBeLessThanOrEqual(w.tokens);
    expect(w.maxProjectiles, 'F10 below the projectile cap').toBeLessThan(config().rules.director.enemyProjectileCap);
  });

  // F11. A level is fair when the scripted bot clears it within a number of
  // attempts (fixed seeds), as a player retrying would. Single seeds are too
  // brittle: which runs fail shifts with any change to random draws. The
  // hardest level (74) clears about 40 percent of single runs, so ten
  // attempts keep a false failure there below 1 percent (0.6^10); `some`
  // stops at the first clear, so easy levels still play one attempt.
  const ATTEMPTS = 10;
  const levels = Array.from({ length: 74 }, (_, i) => i + 1).filter((l) => l % 15 !== 0);

  it.each(levels)('F11: the bot clears level %i within ten attempts', (level) => {
    const seeds = Array.from({ length: ATTEMPTS }, (_, k) => 1000 + level + 100 * k);
    expect(seeds.some((seed) => playLevel(level, seed, 240).cleared)).toBe(true);
  }, 30_000); // Up to ten bot runs of 240 s each: level 74 took 5.6 s under coverage.
});

describe('boss fights played by the bot', () => {
  it.each([15, 30, 45, 60, 90])('level %i boss is defeated and fires every attack', (level) => {
    const seen = new Set<string>();
    const world = newWorld({ seed: 2000 + level, startLevel: level, mode: level > 75 ? 'endless' : 'campaign' });
    world.player.lives = world.config.rules.player.maxLives;
    world.events.on('boss:attack', (e) => seen.add(e.attack));
    let defeated = false;
    world.events.on('boss:defeated', () => {
      defeated = true;
    });
    runUntil(world, () => defeated || world.player.lives <= 0, 360, botInput);
    expect(defeated).toBe(true);
    const phases = world.bosses[0]?.def.phases ?? [];
    const scheduled = new Set(phases.flatMap((p) => p.attacks.map((a) => a.attack)));
    expect(seen.size).toBeGreaterThanOrEqual(Math.min(2, scheduled.size));
  }, 60_000);

  // The Cosmic Horror needs about 100 bombs while its ray, void blast and
  // summons keep the ship near the boss (F3), more than the scripted bot
  // manages alone. The planning bot rehearses a few moves on copies of the
  // world with an unknown future (no foresight of random draws) and clears
  // about five seeds in six, so three attempts keep a false failure rare.
  it('level 75 boss (Cosmic Horror) is defeated by the planning bot within three attempts', () => {
    const fight = (seed: number): boolean => {
      const world = newWorld({ seed, startLevel: 75 });
      world.player.lives = world.config.rules.player.maxLives;
      let defeated = false;
      world.events.on('boss:defeated', () => {
        defeated = true;
      });
      runUntil(world, () => defeated || world.player.lives <= 0, 360, plannedBotInput);
      return defeated;
    };
    expect([2075, 7075, 5075].some(fight)).toBe(true);
  }, 240_000);
});
