import { describe, expect, it } from 'vitest';
import { distancePointToSegment, nearestBandEntry, nearestCircleEntry, nearestRectEntry, pointAlongSegment } from '../../shared/beam-geometry.ts';

describe('sandbox beam geometry', () => {
  const from = { x: 0, y: 0 };
  const to = { x: 100, y: 0 };

  it('finds the first entry into the nearest circle on the beam path', () => {
    expect(nearestCircleEntry(from, to, { x: 70, y: 0, radius: 10 })).toBe(60);
    expect(nearestCircleEntry(from, to, { x: 40, y: 30, radius: 5 })).toBeNull();
    expect(nearestCircleEntry(from, to, { x: 120, y: 0, radius: 5 })).toBeNull();
  });

  it('passes a circle behind its start, and starts inside one at once', () => {
    expect(nearestCircleEntry(from, to, { x: -40, y: 0, radius: 10 })).toBeNull();
    expect(nearestCircleEntry(from, to, { x: -5, y: 0, radius: 10 })).toBe(0);
  });

  it('accepts a target entry coincident with the clipped segment endpoint', () => {
    expect(nearestCircleEntry(from, { x: 90, y: 0 }, { x: 100, y: 0, radius: 10 })).toBe(90);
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
  it('finds the first entry into an expanded rectangle and rejects misses', () => {
    expect(nearestRectEntry(from, to, { x: 40, y: -10, width: 20, height: 20 })).toBe(40);
    expect(nearestRectEntry(from, to, { x: 40, y: 5, width: 20, height: 20 })).toBeNull();
    expect(nearestRectEntry(from, from, { x: -1, y: -1, width: 2, height: 2 })).toBeNull();
  });

  it('blocks both solid sides of a band but leaves its safe gap open', () => {
    const band = { y: 0, height: 20, gapX: 40, gapWidth: 20 };
    expect(nearestBandEntry({ x: 30, y: -50 }, { x: 30, y: 50 }, band, 2)).toBe(38);
    expect(nearestBandEntry({ x: 50, y: -50 }, { x: 50, y: 50 }, band, 2)).toBeNull();
    expect(nearestBandEntry({ x: 70, y: -50 }, { x: 70, y: 50 }, band, 2)).toBe(38);
  });

});
