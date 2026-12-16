export interface FlightState {
  angle: number;
  angularVelocity: number;
  vx: number;
  vy: number;
  bank?: number;
}
export interface FlightInput {
  steer: number;
  thrust: number;
  brake: number;
}
export interface FlightSettings {
  turnSpeed: number;
  spinInertia: number;
  zeroG: boolean;
  driftPct: number;
  acceleration: number;
  brakeRatio?: number;
  maxSpeed: number;
  gravityX?: number;
  gravityY?: number;
}
export interface FlightStepResult extends FlightState {
  bank: number;
  thrustOutput: number;
  brakeOutput: number;
}
export declare function stepShipFlight(state: FlightState, input: FlightInput, settings: FlightSettings, dt: number): FlightStepResult;
