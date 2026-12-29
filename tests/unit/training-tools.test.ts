import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { TrainingTools } from '../../js/modules/app/training-tools.ts';
import { NO_INPUT, type InputSnapshot, type World } from '../../js/modules/world/types.ts';
import { newWorld } from '../helpers/world.ts';

function setup() {
  const world = newWorld();
  const autopilot = { toggle: vi.fn(), set: vi.fn(), drive: vi.fn((_world: World, player: InputSnapshot) => player) };
  const tools = new TrainingTools(autopilot, () => world.run.score);
  const save = vi.spyOn(tools.recorder, 'downloadJsonLines').mockReturnValue(undefined);
  return { world, autopilot, tools, save };
}

describe('training tools', () => {
  it('records nothing until F8, and saves the file at the second F8', () => {
    const { world, tools, save } = setup();
    world.run.score = 500;
    tools.drive(world, NO_INPUT);
    expect(tools.recorder.getFrameCount()).toBe(0);
    tools.press('F8');
    world.run.score = 600;
    tools.drive(world, NO_INPUT);
    tools.drive(world, NO_INPUT);
    expect(save).not.toHaveBeenCalled();
    tools.press('F8');
    expect(save).toHaveBeenCalledOnce();
    const frames = tools.recorder.toJsonLines().split('\n').map((line): unknown => JSON.parse(line));
    // Only the points won since the start count.
    expect(frames).toMatchObject([{ step: 0, reward: 1 }, { step: 1, reward: 0 }]);
  });

  it('records what the model flies, not what the player pressed', () => {
    const { world, autopilot, tools } = setup();
    const flown = { ...NO_INPUT, fireHeld: true };
    autopilot.drive.mockReturnValue(flown);
    tools.press('F8');
    expect(tools.drive(world, NO_INPUT)).toBe(flown);
    expect(JSON.parse(tools.recorder.toJsonLines())).toMatchObject({ action: { fire: 1 } });
  });

  it('switches the autopilot with F9 and leaves other keys alone', () => {
    const { autopilot, tools } = setup();
    tools.press('a');
    expect(autopilot.toggle).not.toHaveBeenCalled();
    tools.press('F9');
    expect(autopilot.toggle).toHaveBeenCalledOnce();
    expect(tools.recorder.isRecording()).toBe(false);
    tools.setAutopilot(true);
    expect(autopilot.set).toHaveBeenCalledWith(true);
  });

  it('exists only on the development server', () => {
    const main = readFileSync('js/main.ts', 'utf8');
    expect(main).toContain('import.meta.env.DEV ? new TrainingTools(');
    expect(main.match(/new TrainingTools\(/g)).toHaveLength(1);
    expect(main).not.toContain('StarEaterBcRecorder');
  });
});
