import { describe, expect, it } from 'vitest';
import { LEVEL_JUMP_PAUSE_MS, LevelJumpInput } from '../../js/modules/input/level-jump.ts';
import { ENDLESS_JUMP_SPAN, jumpToLevel } from '../../js/modules/progression/level-flow.ts';
import { newWorld } from '../helpers/world.ts';

describe('level jump input', () => {
  it('commits typed digits on Enter', () => {
    const input = new LevelJumpInput();
    expect(input.key('4', 0)).toBeNull();
    expect(input.key('2', 10)).toBeNull();
    expect(input.pending).toBe('42');
    expect(input.key('Enter', 20)).toBe(42);
    expect(input.pending).toBe('');
    expect(input.key('Enter', 30)).toBeNull();
  });

  it('commits after a pause, once', () => {
    const input = new LevelJumpInput();
    input.key('7', 100);
    expect(input.tick(100 + LEVEL_JUMP_PAUSE_MS - 1)).toBeNull();
    expect(input.tick(100 + LEVEL_JUMP_PAUSE_MS)).toBe(7);
    expect(input.tick(100 + 2 * LEVEL_JUMP_PAUSE_MS)).toBeNull();
  });

  it('ignores other keys and clears on Escape', () => {
    const input = new LevelJumpInput();
    input.key('1', 0);
    expect(input.key('a', 1)).toBeNull();
    input.key('Escape', 2);
    expect(input.pending).toBe('');
  });
});

describe('jumpToLevel', () => {
  it('jumps only in an invincible run', () => {
    const plain = newWorld();
    expect(jumpToLevel(plain, 10)).toBe(false);
    expect(plain.run.level).toBe(1);
    const world = newWorld({ invincible: true });
    expect(jumpToLevel(world, 30)).toBe(true);
    expect(world.run.level).toBe(30);
    expect(world.run.plan.level).toBe(30);
    expect(world.run.maxLevel).toBe(30);
  });

  it('keeps the jump inside the run mode', () => {
    const world = newWorld({ invincible: true });
    expect(jumpToLevel(world, 0)).toBe(false);
    expect(jumpToLevel(world, 76)).toBe(false);
    const endless = newWorld({ invincible: true, mode: 'endless' });
    const start = endless.config.progression.endless.startLevel;
    expect(jumpToLevel(endless, start - 1)).toBe(false);
    expect(jumpToLevel(endless, start + ENDLESS_JUMP_SPAN)).toBe(true);
    expect(jumpToLevel(endless, start + ENDLESS_JUMP_SPAN + 1)).toBe(false);
  });
});
