import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pulseNumbers } from '../../sandbox/weapon-numbers.ts';
import { SLIDERS } from '../helpers/sandbox.ts';

const sandbox = readFileSync(join(process.cwd(), 'sandbox', 'starship-sandbox.html'), 'utf8');

describe('sandbox Ion Pulse parity contract', () => {
  it('clears hostile projectiles reached by the player pulse before resolving ship contact', () => {
    expect(sandbox).toContain('Ion Pulse clears every hostile projectile the front reaches.');
    expect(sandbox).toContain('Math.hypot(ep.x - p.x, ep.y - p.y) <= p.r + 4');
    expect(sandbox.indexOf('Ion Pulse clears every hostile projectile')).toBeLessThan(
      sandbox.indexOf('Resolve any surviving hostile shots after pulse clearing'),
    );
  });

  it('defers hostile projectile contact until after the pulse update', () => {
    const move = sandbox.indexOf('Move hostile shots first');
    const pulse = sandbox.indexOf('for (let i = pulses.length - 1; i >= 0; i--)');
    const contact = sandbox.indexOf('Resolve any surviving hostile shots after pulse clearing');
    expect(move).toBeGreaterThan(-1);
    expect(move).toBeLessThan(pulse);
    expect(pulse).toBeLessThan(contact);
  });

  it('uses the production secondary-pulse timing and half-strength contract', () => {
    const [first, second] = [pulseNumbers(SLIDERS.best, false), pulseNumbers(SLIDERS.best, true)];
    expect(first).toMatchObject({ echoes: true, echoDelay: 0.25, damage: 100, push: 120 });
    expect(second).toMatchObject({ radius: first.radius, damage: 50, push: 60 });
    expect(pulseNumbers(SLIDERS.start, false).echoes).toBe(false);
    expect(sandbox).toContain('pendingIonEcho -= dt');
    expect(sandbox).toContain('fireIon(true)');
  });

  it('starts at zero radius and clamps expansion to the configured maximum', () => {
    expect(sandbox).toContain('x: ship.x, y: ship.y, r: 0, maxR: pulse.radius');
    expect(sandbox).toContain('p.r = Math.min(p.maxR, p.r + p.speed * dt)');
  });
});
