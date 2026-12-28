import { describe, expect, it, vi } from 'vitest';
import type { AgentAction } from '../../js/ai-agent-bridge.ts';
import { Autopilot } from '../../js/modules/app/autopilot.ts';
import { NO_INPUT } from '../../js/modules/world/types.ts';
import { newWorld } from '../helpers/world.ts';

const RIGHT: AgentAction = { move_dir: 3, aim_x: 1, aim_y: 0, fire: 1, dash: 0 };

function setup(act: () => Promise<AgentAction & { value: number }> = () => Promise.resolve({ ...RIGHT, value: 0 })) {
  let loaded = false;
  const bot = { act: vi.fn(act), isLoaded: () => loaded, resetEpisode: vi.fn(), setRole: vi.fn() };
  const load = vi.fn(() => {
    loaded = true;
    return Promise.resolve();
  });
  return { bot, load, pilot: new Autopilot(bot, load) };
}

describe('autopilot', () => {
  it('leaves the ship to the player until it is switched on', () => {
    const { bot, load, pilot } = setup();
    expect(pilot.drive(newWorld(), NO_INPUT)).toBe(NO_INPUT);
    expect(load).not.toHaveBeenCalled();
    expect(bot.act).not.toHaveBeenCalled();
  });

  it('flies by the answer of the model, and gives the ship back', async () => {
    const { pilot } = setup();
    const world = newWorld();
    pilot.toggle();
    expect(pilot.drive(world, NO_INPUT)).toBe(NO_INPUT);
    await vi.waitFor(() => { expect(pilot.drive(world, NO_INPUT)).toMatchObject({ moveX: 1, moveY: 0, fireHeld: true }); });
    pilot.toggle();
    expect(pilot.drive(world, NO_INPUT)).toBe(NO_INPUT);
  });

  it('tells the model which mode it flies', () => {
    const { bot, pilot } = setup();
    pilot.set(true);
    pilot.drive(newWorld(), NO_INPUT);
    expect(bot.setRole).toHaveBeenLastCalledWith('campaign');
    const survival = setup();
    survival.pilot.set(true);
    survival.pilot.drive(newWorld({ mode: 'endless' }), NO_INPUT);
    expect(survival.bot.setRole).toHaveBeenLastCalledWith('autopilot');
  });

  it('asks the model one question at a time', () => {
    const { bot, pilot } = setup(() => new Promise(() => undefined));
    pilot.set(true);
    for (let i = 0; i < 3; i++) pilot.drive(newWorld(), NO_INPUT);
    expect(bot.act).toHaveBeenCalledTimes(1);
  });

  it('keeps the player flying when the model fails, and tries a failed load again', async () => {
    const { bot, pilot } = setup(() => Promise.reject(new Error('no answer')));
    pilot.set(true);
    pilot.drive(newWorld(), NO_INPUT);
    await vi.waitFor(() => {
      expect(pilot.drive(newWorld(), NO_INPUT)).toBe(NO_INPUT);
      expect(bot.act.mock.calls.length).toBeGreaterThan(1);
    });
    const load = vi.fn(() => Promise.reject(new Error('no model')));
    const failing = new Autopilot({ ...bot, isLoaded: () => false }, load);
    await vi.waitFor(() => {
      failing.set(true);
      expect(load.mock.calls.length).toBeGreaterThan(1);
    });
  });
});
