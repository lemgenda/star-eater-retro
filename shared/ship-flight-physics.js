/**
 * Shared deterministic ship-flight step used by the game and standalone sandbox.
 * Rendering, input devices and arena collision remain owned by each host.
 */

/**
 * @typedef {{ angle: number, angularVelocity: number, vx: number, vy: number, bank?: number }} FlightState
 * @typedef {{ steer: number, thrust: number, brake: number }} FlightInput
 * @typedef {{ turnSpeed: number, spinInertia: number, zeroG: boolean, driftPct: number, acceleration: number, brakeRatio?: number, maxSpeed: number, gravityX?: number, gravityY?: number }} FlightSettings
 */

/**
 * Advance heading and linear velocity by one deterministic simulation step.
 * Thrust and brake are signed strengths so the game can preserve warp inversion.
 *
 * @param {FlightState} state
 * @param {FlightInput} input
 * @param {FlightSettings} settings
 * @param {number} dt
 * @returns {FlightState & { bank: number, thrustOutput: number, brakeOutput: number }}
 */
export function stepShipFlight(state, input, settings, dt) {
  const steer = Math.max(-1, Math.min(1, input.steer));
  let angularVelocity;
  if (settings.zeroG && settings.spinInertia > 0) {
    angularVelocity = state.angularVelocity + steer * settings.turnSpeed * 7.5 * dt;
    angularVelocity *= Math.pow(settings.spinInertia * 0.5, dt);
    angularVelocity = Math.max(-settings.turnSpeed, Math.min(settings.turnSpeed, angularVelocity));
    if (Math.abs(angularVelocity) < 0.001) angularVelocity = 0;
  } else {
    angularVelocity = steer * settings.turnSpeed;
  }

  const angle = state.angle + angularVelocity * dt;
  const previousBank = state.bank ?? 0;
  const bank = previousBank + (steer - previousBank) * 10 * dt;
  const brakeRatio = settings.brakeRatio ?? 0.8;
  const drive = input.thrust - input.brake * brakeRatio;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  let vx = state.vx + (cos * drive * settings.acceleration + (settings.gravityX ?? 0)) * dt;
  let vy = state.vy + (sin * drive * settings.acceleration + (settings.gravityY ?? 0)) * dt;

  const retention = settings.zeroG
    ? Math.pow(Math.max(0, settings.driftPct), dt * 2.2)
    : Math.pow(0.02, dt);
  vx *= retention;
  vy *= retention;

  const speed = Math.hypot(vx, vy);
  if (speed > settings.maxSpeed) {
    const scale = settings.maxSpeed / speed;
    vx *= scale;
    vy *= scale;
  }

  return {
    angle,
    angularVelocity,
    bank,
    vx,
    vy,
    thrustOutput: Math.max(0, drive),
    brakeOutput: Math.max(0, -drive),
  };
}
