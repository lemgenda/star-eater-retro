/** The training bridge, driven the way the trainer drives it. */
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const BRIDGE = resolve(import.meta.dirname, '../../scripts/training-bridge.ts');

function answers(commands: readonly unknown[]): unknown[] {
  const input = commands.map((c) => (typeof c === 'string' ? c : JSON.stringify(c))).join('\n');
  const run = spawnSync(process.execPath, [BRIDGE], { input: `${input}\n`, encoding: 'utf8' });
  expect(run.stderr).toBe('');
  expect(run.status).toBe(0);
  return run.stdout.trimEnd().split('\n').map((line): unknown => JSON.parse(line));
}

describe('training bridge', () => {
  it('answers the commands of the first simulator and its own, one line each', () => {
    const rows = answers([
      { cmd: 'reset', seed: 5, role: 'hunter' },
      { cmd: 'step', action: { move_dir: 3, aim_x: 1, aim_y: 0, fire: 1, dash: 0 } },
      { cmd: 'step' },
      { cmd: 'reset', seed: 5, role: 'campaign', level: 15, max_steps: 1 },
      { cmd: 'step', action: { ion: 1, beam: 1 } },
      { cmd: 'describe' },
    ]);
    expect(rows).toHaveLength(6);
    expect(rows[0]).not.toHaveProperty('reward');
    expect(rows[1]).toMatchObject({ terminated: false, truncated: false, info: { step: 1, wave: 76, mode: 'endless' } });
    expect(rows[2]).toMatchObject({ info: { step: 2 } });
    expect(rows[4]).toMatchObject({ truncated: true, info: { step: 1, level: 15, mode: 'campaign' } });
    expect(rows[5]).toMatchObject({ levels: 75 });
  }, 20_000);

  it('answers a mistake with an error and goes on', () => {
    const rows = answers(['nonsense', { cmd: 'fly' }, { cmd: 'step', action: { move_dir: 'left' } }, { cmd: 'reset', mode: 'campaign', level: 90 }, { cmd: 'step' }]);
    for (const row of rows.slice(0, 4)) expect(row).toHaveProperty('error');
    expect(rows[4]).toHaveProperty('reward');
  }, 20_000);
});
