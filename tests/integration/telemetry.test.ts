/**
 * The D-07 telemetry helper (spec 20.5): a short bot run in Endless Mode
 * must report a rate for the gun's counter, an estimate for every
 * mastery goal and the pickups the spawn table placed.
 */
import { describe, expect, it } from 'vitest';
import { masteryTracks } from '../../js/modules/mastery/mastery-tracks.ts';
import { measureEndless } from '../helpers/telemetry.ts';
import { config } from '../helpers/world.ts';

describe('bot telemetry (D-07)', () => {
  it('reports counter rates, goal estimates and spawn totals', () => {
    const report = measureEndless(7, 2);
    expect(report.perMinute.blasterShots).toBeGreaterThan(0);
    const ids = report.goals.map((g) => g.id);
    for (const track of masteryTracks(config())) expect(ids).toContain(track.id);
    const gun = report.goals.filter((g) => g.counter === 'blasterShots');
    for (const goal of gun) expect(Number.isFinite(goal.minutes)).toBe(true);
    const spawned = Object.values(report.pickups).reduce((n, t) => n + t.spawned, 0);
    expect(spawned).toBeGreaterThan(0);
    expect(Object.values(report.pickups).every((t) => t.refused === 0)).toBe(true);
  }, 120_000);
});
