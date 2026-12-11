import { describe, expect, it } from 'vitest';
import { alphaHex, collectableMotion, phaseOf, popScale } from '../../js/modules/render/collectable-painter.ts';

const samples = Array.from({ length: 400 }, (_, i) => i * 0.025);

describe('pickup idle animation', () => {
  it('pops in from nothing with a small overshoot, then settles at full size', () => {
    expect(popScale(0)).toBeCloseTo(0, 6);
    expect(popScale(1)).toBeCloseTo(1, 6);
    const peak = Math.max(...samples.slice(0, 20).map(popScale));
    expect(peak).toBeGreaterThan(1);
    expect(peak).toBeLessThan(1.15);
  });

  it('floats gently and keeps the glow and twinkle in range', () => {
    for (const age of samples) {
      const m = collectableMotion('goldStar', age, phaseOf(7), false);
      expect(Math.abs(m.dy)).toBeLessThanOrEqual(3);
      expect(Math.abs(m.rotate)).toBeLessThanOrEqual(0.22);
      expect(m.glow).toBeGreaterThanOrEqual(0.2);
      expect(m.glow).toBeLessThanOrEqual(0.9);
      expect(m.twinkle).toBeGreaterThanOrEqual(0);
      expect(m.twinkle).toBeLessThanOrEqual(1);
    }
    expect(samples.some((age) => collectableMotion('goldStar', age, 0, false).twinkle > 0.9)).toBe(true);
  });

  it('keeps Azure Bombs in place with a target ring instead of floating', () => {
    for (const age of samples) {
      const m = collectableMotion('azureBomb', age, 1, false);
      expect(m.dy).toBe(0);
      expect(m.ring).not.toBeNull();
    }
  });

  it('rocks the Red Rocket without a twinkle', () => {
    expect(samples.every((age) => collectableMotion('redRocket', age, 2, false).twinkle === 0)).toBe(true);
    expect(samples.some((age) => Math.abs(collectableMotion('redRocket', age, 2, false).rotate) > 0.1)).toBe(true);
  });

  it('holds still under the Reduce motion setting', () => {
    expect(collectableMotion('blueStar', 3.3, 1, true)).toEqual({ dx: 0, dy: 0, scale: 1, rotate: 0, glow: 0.6, twinkle: 0, ring: null });
    expect(collectableMotion('azureBomb', 3.3, 1, true).ring).toBeNull();
  });

  it('gives neighbouring pickups different phases', () => {
    expect(phaseOf(1)).not.toBeCloseTo(phaseOf(2), 3);
    expect(alphaHex(0)).toBe('00');
    expect(alphaHex(1)).toBe('ff');
    expect(alphaHex(2)).toBe('ff');
  });
});
