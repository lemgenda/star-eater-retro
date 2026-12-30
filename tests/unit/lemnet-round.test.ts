/** LemNet: the rounds of a run, what the Admiral learns about the player, and its orders. */
import { describe, expect, it } from 'vitest';
import { enemyDef } from '../../js/modules/config/game-config.ts';
import type { StrategyId } from '../../js/modules/config/lemnet-schema.ts';
import { killEnemy } from '../../js/modules/combat/damage.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { distance } from '../../js/modules/core/vec2.ts';
import { sectorOf } from '../../js/modules/endless/endless-damage.ts';
import { newWatch, watchPlayer, whereSoon } from '../../js/modules/lemnet/player-watch.ts';
import type { Fleet } from '../../js/modules/lemnet/prices.ts';
import { newLemnet, type Admiral, type LemnetState } from '../../js/modules/lemnet/lemnet-state.ts';
import { RULE_ADMIRAL } from '../../js/modules/lemnet/rule-admiral.ts';
import { EMPTY_HANGAR } from '../../js/modules/mastery/mastery-tracker.ts';
import { canContinue } from '../../js/modules/progression/level-flow.ts';
import { startRun } from '../../js/modules/simulation/simulation.ts';
import type { World } from '../../js/modules/world/types.ts';
import { config, run, runUntil } from '../helpers/world.ts';

const c = config();

const buys = (strategy: StrategyId, fleet: Fleet): Admiral => ({ ...RULE_ADMIRAL, buy: () => ({ strategy, fleet }) });
const RAMMERS: Fleet = { ships: ['rammer.teal', 'rammer.teal', 'rammer.teal'], bosses: [] };

function lemnetRun(admiral = RULE_ADMIRAL, round = 1): { world: World; state: LemnetState } {
  const state = newLemnet(admiral);
  const world = startRun(c, { seed: 11, mode: 'endless', assist: false, startLevel: 75 + round, hangar: EMPTY_HANGAR, options: { disableInversion: false, invincible: true, warp: false, killerRam: false }, lemnet: state });
  return { world, state };
}

const playing = (world: World): boolean => world.flow.phase === 'active' || world.flow.phase === 'bossFight';

function destroyAll(world: World): void {
  for (const enemy of [...world.enemies]) killEnemy(world, enemy, 'starBlaster');
}

describe('a round of LemNet', () => {
  it('is won when the whole fleet is destroyed, and none of it returns', () => {
    const { world, state } = lemnetRun(buys('swarm', RAMMERS));
    expect(world.run.plan.mission).toEqual({ id: 'killAll', goal: 3 });
    let destroyed = 0;
    world.events.on('enemy:killed', () => { destroyed += 1; });
    runUntil(world, (w) => { if (playing(w)) destroyAll(w); return state.round === 2; }, 60);
    expect(state.round).toBe(2);
    expect(destroyed).toBe(3);
    expect(world.run.perkOffer).toBeNull();
    expect(canContinue(world)).toBe(false);
  });

  it('has at most ten ships on the field', () => {
    const { world } = lemnetRun(buys('swarm', { ships: Array.from({ length: 20 }, () => 'rammer.teal' as const), bosses: [] }), 20);
    let most = 0;
    runUntil(world, (w) => { most = Math.max(most, w.enemies.length); return false; }, 25);
    expect(most).toBe(c.lemnet.field);
  });

  it('keeps the units as strong as their price says in a late round', () => {
    const { world } = lemnetRun(buys('siege', RAMMERS), 40);
    runUntil(world, (w) => w.enemies.length === 3, 20);
    expect(sectorOf(world)).toBe(1);
    for (const enemy of world.enemies) {
      expect(enemy.hp).toBe(enemyDef(c, 'rammer.teal').hp);
      expect([enemy.speedScale, enemy.cooldownScale]).toEqual([1, 1]);
    }
  });

  it('is won when the bosses are beaten, whatever escort is left', () => {
    const { world } = lemnetRun(buys('flagship', { ships: ['rammer.teal'], bosses: [{ boss: 'meteorCommander', skill: null }] }), 10);
    expect(world.run.plan.kind).toBe('endlessBoss');
    runUntil(world, (w) => w.bosses.length === 1 && playing(w), 20);
    expect(world.bosses[0]?.def.id).toBe('meteorCommander');
  });

  it('refuses a fleet that is not paid for', () => {
    expect(() => lemnetRun(buys('elite', { ships: ['destroyer.pink'], bosses: [] }))).toThrow(RangeError);
  });

  it('goes the same way for the same seed', () => {
    const places = [1, 2].map(() => {
      const { world } = lemnetRun(undefined, 8);
      run(world, 15);
      return world.enemies.map(({ def, pos }) => [def.id, pos.x, pos.y]);
    });
    expect(places[0]?.length).toBeGreaterThan(0);
    expect(places[0]).toEqual(places[1]);
  });
});

describe('an ambush', () => {
  const four: Fleet = { ships: ['rammer.teal', 'rammer.teal', 'rammer.teal', 'rammer.teal'], bosses: [] };

  it('holds half of the ships back until the Shield was used', () => {
    const { world, state } = lemnetRun(buys('ambush', four), 2);
    runUntil(world, playing, 10);
    run(world, 5);
    expect(state.reserve).toHaveLength(2);
    expect(world.enemies).toHaveLength(2);
    world.powers.shield.status = 'cooldown';
    world.powers.shield.remaining = 20;
    run(world, 5);
    expect(state.reserve).toHaveLength(0);
    expect(world.enemies).toHaveLength(4);
  });

  it('does not wait longer than the rules say', () => {
    const { world, state } = lemnetRun(buys('ambush', four), 2);
    runUntil(world, playing, 10);
    run(world, c.lemnet.ambush.waitAtMost + 1);
    expect(state.reserve).toHaveLength(0);
  });
});

describe('what the Admiral learns about the player', () => {
  /** Moves the player on a circle and lets the Admiral watch. */
  function circle(world: World, seconds: number, rate: number): ReturnType<typeof newWatch> {
    const watch = newWatch();
    for (let t = 0; t < seconds; t += STEP) {
      const angle = t * rate;
      world.player.vel = { x: 200 * Math.cos(angle), y: 200 * Math.sin(angle) };
      world.player.pos = { x: 640 + (200 / rate) * Math.sin(angle), y: 360 - (200 / rate) * Math.cos(angle) };
      watchPlayer(world, watch, STEP);
    }
    return watch;
  }

  it('knows which way it turns and where that leads', () => {
    const { world } = lemnetRun();
    const watch = circle(world, 6, 1);
    expect(watch.turn).toBeCloseTo(1, 1);
    const straight = { x: world.player.pos.x + world.player.vel.x, y: world.player.pos.y + world.player.vel.y };
    const real = { x: 640 + 200 * Math.sin(7), y: 360 - 200 * Math.cos(7) };
    expect(distance(whereSoon(world, watch, 1), real)).toBeLessThan(distance(straight, real));
  });

  it('never expects the player outside the field', () => {
    const { world } = lemnetRun();
    const watch = newWatch();
    world.player.pos = { x: 1200, y: 360 };
    world.player.vel = { x: 300, y: 0 };
    for (let i = 0; i < 120; i++) watchPlayer(world, watch, STEP);
    expect(whereSoon(world, watch, 3).x).toBeLessThan(c.rules.arena.width);
  });

  it('keeps it from round to round', () => {
    const { world, state } = lemnetRun(buys('swarm', RAMMERS));
    runUntil(world, playing, 10);
    run(world, 14);
    const learnt = { ...state.lessons };
    expect(Object.keys(learnt).length).toBeGreaterThan(0);
    runUntil(world, (w) => { if (playing(w)) destroyAll(w); return state.round === 2; }, 60);
    expect(state.lessons).toMatchObject(learnt);
    expect(state.record.swarm).toBeDefined();
  });
});

describe('the orders', () => {
  it('make the ships leave a player with Star Power, without firing', () => {
    const { world } = lemnetRun(buys('swarm', RAMMERS));
    runUntil(world, (w) => w.enemies.length === 3 && w.enemies.every((e) => e.spawning <= 0), 20);
    world.player.starPower = 8;
    run(world, 0.5);
    // One ship is near the player, the others are out of reach and go on fighting.
    const near = world.enemies[0];
    if (near === undefined) throw new Error('no ship on the field');
    near.pos = { x: world.player.pos.x + 200, y: world.player.pos.y };
    run(world, 0.3);
    expect(near.order?.hold).toBe(true);
    const before = distance(near.pos, world.player.pos);
    run(world, 0.7);
    expect(distance(near.pos, world.player.pos)).toBeGreaterThan(before);
  });

  it('let a ship fight on that is far from a player with Star Power, so the round can end', () => {
    const { world } = lemnetRun(buys('swarm', RAMMERS));
    runUntil(world, (w) => w.enemies.length === 3 && w.enemies.every((e) => e.spawning <= 0), 20);
    world.player.starPower = 8;
    for (const enemy of world.enemies) enemy.pos = { x: world.player.pos.x + 400, y: world.player.pos.y };
    run(world, 0.3);
    for (const enemy of world.enemies) expect(enemy.order?.hold ?? false).toBe(false);
  });

  it('are given only in LemNet', () => {
    const world = startRun(c, { seed: 4, mode: 'endless', assist: false, hangar: EMPTY_HANGAR });
    run(world, 8);
    expect(world.enemies.length).toBeGreaterThan(0);
    for (const enemy of world.enemies) expect(enemy.order).toBeNull();
  });
});

describe('the orders for a boss', () => {
  function bossFight(boss: 'skullReaper' | 'cosmicHorror'): { world: World; state: LemnetState } {
    const { world, state } = lemnetRun(buys('flagship', { ships: ['rammer.teal'], bosses: [{ boss, skill: null }] }), 45);
    runUntil(world, (w) => w.flow.phase === 'bossFight', 20);
    return { world, state };
  }

  it('try every attack it has, and never the same one three times in a row', () => {
    const { world } = bossFight('cosmicHorror');
    const attacks: string[] = [];
    world.events.on('boss:attack', ({ attack }) => { attacks.push(attack); });
    run(world, 40);
    expect(new Set(attacks)).toEqual(new Set(['tentacleWhip', 'cosmicRay', 'voidBlast']));
    attacks.forEach((attack, i) => { expect(i >= 2 && attacks[i - 1] === attack && attacks[i - 2] === attack).toBe(false); });
  });

  it('let it dash at the player, but only within its own band', () => {
    const { world } = bossFight('skullReaper');
    const [boss] = world.bosses;
    if (boss === undefined) throw new Error('No boss');
    world.player.pos = { x: 1100, y: 680 };
    run(world, 4);
    const lowest = c.rules.arena.height * 0.6;
    expect(boss.pos.x).toBeGreaterThan(900);
    expect(boss.pos.y).toBeLessThanOrEqual(lowest + 1);
  });
});
