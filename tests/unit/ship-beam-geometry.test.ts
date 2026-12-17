import { describe, expect, it } from 'vitest';
import { distancePointToSegment, nearestCircleEntry, pointAlongSegment } from '../../shared/beam-geometry.ts';

describe('sandbox beam geometry', () => {
  const from = { x: 0, y: 0 };
  const to = { x: 100, y: 0 };

  it('finds the first entry into the nearest circle on the beam path', () => {
    expect(nearestCircleEntry(from, to, { x: 70, y: 0, radius: 10 })).toBe(60);
    expect(nearestCircleEntry(from, to, { x: 40, y: 30, radius: 5 })).toBeNull();
    expect(nearestCircleEntry(from, to, { x: 120, y: 0, radius: 5 })).toBeNull();
  });

  it('clips the beam at the first blocker without extending beyond it', () => {
    const entry = nearestCircleEntry(from, to, { x: 40, y: 0, radius: 8 });
    expect(entry).not.toBeNull();
    const clipped = pointAlongSegment(from, to, entry ?? 0);
    expect(clipped).toEqual({ x: 32, y: 0 });
  });

  it('measures projectile distance to the reached beam segment', () => {
    expect(distancePointToSegment({ x: 45, y: 3 }, from, to)).toBe(3);
    expect(distancePointToSegment({ x: 120, y: 0 }, from, to)).toBe(20);
    expect(distancePointToSegment({ x: 45, y: 0 }, from, from)).toBe(45);
  });
});
