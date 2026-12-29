import { describe, expect, it } from 'vitest';
import { agentActionToWingman, wingmanToAgentAction, type AgentAction } from '../../js/ai-agent-bridge.ts';
import { extractWingmanObservation } from '../../js/modules/ai/wingman-view.ts';
import { extractWorldObservation, STATUS } from '../../js/modules/ai/world-view.ts';
import { WINGMAN_ROLES, type WingmanRole } from '../../js/modules/config/wingmen-schema.ts';
import { callWingmen } from '../../js/modules/wingmen/call-wingmen.ts';
import type { WingmanState, World } from '../../js/modules/world/types.ts';
import { startRun, stepWorld } from '../../js/modules/simulation/simulation.ts';
import { inPlay } from '../../js/modules/world/in-play.ts';
import { NO_INPUT } from '../../js/modules/world/types.ts';
import { WingmanRun, type WingmanOptions, type WingmanResult } from '../../tooling/wingman-run.ts';
import { config, runUntil } from '../helpers/world.ts';

const IDLE: AgentAction = { move_dir: 0, aim_x: 0, aim_y: 0, fire: 0, dash: 0, ion: 0, beam: 0 };
const START = config().progression.endless.startLevel;

/** One call, or its first `steps`. */
function fly(role: WingmanRole, options: Partial<WingmanOptions> = {}, steps = 2500): WingmanResult[] {
  const run = new WingmanRun(config(), role, { seed: 3, level: START, ...options });
  const results: WingmanResult[] = [];
  for (let i = 0; i < steps && results.at(-1)?.terminated !== true; i++) results.push(run.step(IDLE));
  return results;
}

const total = (results: readonly WingmanResult[]): number => results.reduce((sum, r) => sum + r.reward, 0);

/** A quiet field of Survival with one wingman, 100 px to the right of the player. */
function field(role: WingmanRole): { world: World; w: WingmanState } {
  const world = startRun(config(), { seed: 1, mode: 'endless', assist: false });
  runUntil(world, () => inPlay(world), 10);
  for (const list of [world.enemies, world.projectiles, world.collectables, world.beams, world.hazards]) list.length = 0;
  world.director.queue.length = 0;
  world.player.vel = { x: 0, y: 0 };
  callWingmen(world, role);
  world.wingmen.length = 1;
  const [w] = world.wingmen;
  if (w === undefined) throw new Error('no wingman');
  w.pos = { x: world.player.pos.x + 100, y: world.player.pos.y };
  return { world, w };
}

describe('training a wingman', () => {
  it.each(WINGMAN_ROLES)('plays the same call of a %s for the same seed, in finite numbers of the usual shape', (role) => {
    const results = fly(role, { pilot: 'rules' }, 300);
    expect(results).toEqual(fly(role, { pilot: 'rules' }, 300));
    const shape = (r: WingmanResult): string => [r.ego.length, r.entities.length, r.entity_mask.length, r.status.length].join();
    expect([...new Set(results.map(shape))]).toEqual([`16,32,32,${String(STATUS.length)}`]);
    expect(results.every((r) => [r.reward, ...r.ego, ...r.status, ...r.entities.flat()].every(Number.isFinite))).toBe(true);
  });

  it('ends when the time of the call is over', () => {
    const results = fly('sentinel', { pilot: 'rules', seed: 1 });
    expect(results.at(-1)).toMatchObject({ terminated: true, info: { destroyed: false } });
    expect(Math.abs(results.length - config().wingmen.roles.sentinel.seconds * 60)).toBeLessThanOrEqual(2);
  });

  it.each(WINGMAN_ROLES)('pays the pilot of the rules more than an idle %s', (role) => {
    const seeds = [1, 2];
    const sum = (pilot: 'rules' | 'model'): number => seeds.reduce((all, seed) => all + total(fly(role, { seed, pilot }, 700)), 0);
    expect(sum('rules')).toBeGreaterThan(sum('model') + 2);
  });

  it('gives the moves of the rules in the words of the model, and none when the model flies', () => {
    const taught = fly('berserker', { pilot: 'rules' }, 600).map((r) => r.info.action);
    expect(taught.every((action) => action !== null)).toBe(true);
    expect(taught.some((action) => action?.fire === 1 && action.move_dir > 0)).toBe(true);
    expect(fly('berserker', {}, 60).every((r) => r.info.action === null)).toBe(true);
  });

  it('flies in Survival only', () => {
    expect(() => fly('pirate', { mode: 'campaign' })).toThrow(RangeError);
  });
});

describe('what the model sees of a wingman', () => {
  it('stands in the place of the ship, with the player as the first friend however far it is', () => {
    const { world, w } = field('sentinel');
    const seen = extractWingmanObservation(world, w);
    const { width, height } = world.config.rules.arena;
    expect(seen.ego[0]).toBeCloseTo((w.pos.x / width) * 2 - 1);
    expect(seen.entities[0]?.map((n) => Number(n.toFixed(3)))).toEqual([-Number((200 / width).toFixed(3)), 0, 0, 0, -1, -1, 2, 1].map((n) => n + 0));
    expect(seen.ego[1]).toBeCloseTo((w.pos.y / height) * 2 - 1);
    expect(seen.entity_mask.reduce((a, b) => a + b, 0)).toBe(1);
  });

  it('changes nothing in what the pilot of the player sees', () => {
    const { world } = field('pirate');
    const before = extractWorldObservation(world);
    world.wingmen.length = 0;
    expect(extractWorldObservation(world)).toEqual(before);
  });
});

describe('the controls of a wingman', () => {
  it('flies one way and aims another, and says so in the same words', () => {
    const action: AgentAction = { ...IDLE, move_dir: 3, aim_x: 0, aim_y: -1, fire: 1, beam: 1 };
    const controls = agentActionToWingman(action);
    expect(controls).toEqual({ move: { x: 1, y: 0 }, look: { x: 0, y: -1 }, fire: true, ion: false, beam: true });
    const back = wingmanToAgentAction(controls, 0);
    expect(back).toMatchObject({ move_dir: 3, fire: 1, beam: 1, ion: 0, dash: 0 });
    expect([back.aim_x, back.aim_y].map((n) => Math.round(n))).toEqual([0, -1]);
  });

  it('obeys them: it moves, turns, and a Berserker on the run holds its fire', () => {
    const { world, w } = field('berserker');
    const x = w.pos.x;
    w.controls = agentActionToWingman({ ...IDLE, move_dir: 3, aim_x: 1, aim_y: 0, fire: 1, beam: 1 });
    for (let i = 0; i < 30; i++) stepWorld(world, NO_INPUT, 1 / 60);
    expect(w.pos.x).toBeGreaterThan(x + 40);
    expect(Math.abs(w.facing)).toBeLessThan(0.05);
    expect(w.laser).not.toBeNull();
    world.playerShots.length = 0;
    w.health.shield = 0;
    stepWorld(world, NO_INPUT, 1 / 60);
    expect(w.retreating).toBe(true);
    expect(w.laser).toBeNull();
    expect(world.playerShots).toHaveLength(0);
    for (let i = 0; i < 60 * 9 && w.retreating; i++) stepWorld(world, NO_INPUT, 1 / 60);
    expect(w.retreating).toBe(false);
  });
});
