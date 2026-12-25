import { describe, expect, it } from 'vitest';
import { RetryWait } from '../../js/modules/core/retry-wait.ts';

describe('RetryWait', () => {
  it('doubles the wait after each failure, up to 30 seconds', () => {
    let time = 0;
    const retry = new RetryWait(() => time);
    expect(retry.ready('ship')).toBe(true);
    const waits = Array.from({ length: 9 }, () => {
      retry.failed('ship');
      const from = time;
      while (!retry.ready('ship')) time += 250;
      return time - from;
    });
    expect(waits).toEqual([250, 500, 1000, 2000, 4000, 8000, 16_000, 30_000, 30_000]);
  });

  it('keeps each name apart and forgets a failure after success', () => {
    const retry = new RetryWait(() => 0);
    retry.failed('ship');
    retry.failed('beam');
    expect(retry.ready('shot')).toBe(true);
    retry.succeeded('ship');
    expect(retry.ready('ship')).toBe(true);
    expect(retry.ready('beam')).toBe(false);
    retry.clear();
    expect(retry.ready('beam')).toBe(true);
  });
});
