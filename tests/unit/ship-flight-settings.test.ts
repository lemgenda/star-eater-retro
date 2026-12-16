import { describe, expect, it } from 'vitest';
import { shipFlightSettings } from '../../shared/ship-flight-settings.ts';

describe('shared ship flight configuration', () => {
  it('loads the versioned sandbox-exportable game defaults', () => {
    expect(shipFlightSettings.version).toBe(1);
    expect(shipFlightSettings.flight).toEqual({
      zeroG: true,
      driftPct: 0.579,
      turnSpeed: 3,
      spinInertia: 0.1,
      acceleration: 1500,
      brakeRatio: 0.8,
      maxSpeed: 300,
    });
  });
});
