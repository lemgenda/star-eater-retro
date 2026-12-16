import { describe, expect, it } from 'vitest';
import { stepShipFlight } from '../../shared/ship-flight-physics.js';

const sandboxSettings = {
  turnSpeed: 35 * 0.085,
  spinInertia: 0.1,
  zeroG: true,
  driftPct: 0.22,
  acceleration: 210,
  maxSpeed: 460,
};

describe('shared ship flight physics', () => {
  it('applies W thrust along the current heading', () => {
    const next = stepShipFlight(
      { angle: 0, angularVelocity: 0, vx: 0, vy: 0 },
      { steer: 0, thrust: 1, brake: 0 },
      sandboxSettings,
      1 / 60,
    );

    expect(next.vx).toBeGreaterThan(0);
    expect(next.vy).toBeCloseTo(0);
    expect(next.thrustOutput).toBe(1);
  });

  it('applies S as 80 percent reverse thrust without rotating the ship', () => {
    const next = stepShipFlight(
      { angle: 0, angularVelocity: 0, vx: 100, vy: 0 },
      { steer: 0, thrust: 0, brake: 1 },
      sandboxSettings,
      1 / 60,
    );

    expect(next.vx).toBeLessThan(100);
    expect(next.angle).toBe(0);
    expect(next.thrustOutput).toBe(0);
    expect(next.brakeOutput).toBeCloseTo(0.8);
  });

  it('retains angular momentum after steering input is released', () => {
    const turning = stepShipFlight(
      { angle: 0, angularVelocity: 0, vx: 0, vy: 0 },
      { steer: 1, thrust: 0, brake: 0 },
      sandboxSettings,
      1 / 60,
    );
    const coasting = stepShipFlight(
      { angle: turning.angle, angularVelocity: turning.angularVelocity, vx: 0, vy: 0 },
      { steer: 0, thrust: 0, brake: 0 },
      sandboxSettings,
      1 / 60,
    );

    expect(turning.angularVelocity).toBeGreaterThan(0);
    expect(coasting.angularVelocity).toBeGreaterThan(0);
    expect(coasting.angle).toBeGreaterThan(turning.angle);
  });

  it('caps speed independently of heading', () => {
    const next = stepShipFlight(
      { angle: Math.PI / 2, angularVelocity: 0, vx: 900, vy: 0 },
      { steer: 0, thrust: 0, brake: 0 },
      sandboxSettings,
      1 / 60,
    );

    expect(Math.hypot(next.vx, next.vy)).toBeCloseTo(460);
  });

  it('uses direct steering when zero-G spin inertia is disabled', () => {
    const next = stepShipFlight(
      { angle: 0, angularVelocity: 0, vx: 0, vy: 0 },
      { steer: -1, thrust: 0, brake: 0 },
      { ...sandboxSettings, zeroG: false },
      0.1,
    );

    expect(next.angularVelocity).toBeCloseTo(-sandboxSettings.turnSpeed);
    expect(next.angle).toBeCloseTo(-sandboxSettings.turnSpeed * 0.1);
  });
  it('uses the configured reverse-thrust ratio', () => {
    const next = stepShipFlight(
      { angle: 0, angularVelocity: 0, vx: 100, vy: 0 },
      { steer: 0, thrust: 0, brake: 1 },
      { ...sandboxSettings, brakeRatio: 0.5 },
      1 / 60,
    );

    expect(next.brakeOutput).toBeCloseTo(0.5);
  });

});
