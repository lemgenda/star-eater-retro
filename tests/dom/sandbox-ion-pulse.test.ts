import { describe, expect, it } from 'vitest';
import { pulseNumbers } from '../../sandbox/weapon-numbers.ts';
import { SLIDERS } from '../helpers/sandbox.ts';

describe('sandbox Ion Pulse parity contract', () => {
  it('uses the production secondary-pulse timing and half-strength contract', () => {
    const [first, second] = [pulseNumbers(SLIDERS.best, false), pulseNumbers(SLIDERS.best, true)];
    expect(first).toMatchObject({ echoes: true, echoDelay: 0.25, damage: 100, push: 120 });
    expect(second).toMatchObject({ radius: first.radius, damage: 50, push: 60 });
    expect(pulseNumbers(SLIDERS.start, false).echoes).toBe(false);
  });
});
