/**
 * Browser-side Behavioral Cloning (BC) trajectory recorder and live
 * onnxruntime-web recurrent bot runner for StarEaterRetro.
 *
 * Matches the stateless ONNX signature exported by ShooterAgentOnnxWrapper,
 * and gives a model just the inputs it names, so both versions load:
 *   Inputs:  ego [1, 16], entities [1, 32, 8], h_in [1, 1, 256];
 *            version 2 also status [1, 21], role_id int64 [1]
 *   Outputs: move_logits [1, 9], aim_xy [1, 2], fire_logit [1, 1],
 *            dash_logit [1, 1], value [1, 1], h_out [1, 1, 256];
 *            version 2 also ion_logit [1, 1], beam_logit [1, 1]
 */

import type { AgentObservation } from './modules/ai/world-view.ts';
import { WINGMAN_ROLES } from './modules/config/wingmen-schema.ts';
import type { InputSnapshot, WingmanControls } from './modules/world/types.ts';

export const SHIP_ROLES = ['campaign', 'autopilot', 'shepherd', 'ant', 'hunter', 'assassin', 'admiral'] as const;
export type ShipRole = (typeof SHIP_ROLES)[number];
/** The place of a role in this list is its number in a model of version 2 (`role_id`): the roles of the player's ship, then those of the wingmen: 7 Berserker, 8 Sentinel, 9 Pirate. */
export const SHOOTER_ROLES = [...SHIP_ROLES, ...WINGMAN_ROLES] as const;
export type ShooterRole = (typeof SHOOTER_ROLES)[number];

export interface AgentAction {
  move_dir: number;
  aim_x: number;
  aim_y: number;
  fire: number;
  /** The Shield. */
  dash: number;
  /** The Ion Pulse and the Nose Beam; a model of version 1 does not use them. */
  ion?: number;
  beam?: number;
}

export interface RecordedTransition {
  step: number;
  obs: AgentObservation;
  action: AgentAction;
  reward: number;
  done: boolean;
}

export class StarEaterBcRecorder {
  private readonly frames: RecordedTransition[] = [];
  private active = false;
  private stepIndex = 0;

  start(): void {
    this.frames.length = 0;
    this.stepIndex = 0;
    this.active = true;
  }

  stop(): void {
    this.active = false;
  }

  isRecording(): boolean {
    return this.active;
  }

  getFrameCount(): number {
    return this.frames.length;
  }

  record(obs: AgentObservation, action: AgentAction, reward: number, done: boolean): void {
    if (!this.active) return;
    this.frames.push({
      step: this.stepIndex,
      obs,
      action,
      reward,
      done,
    });
    this.stepIndex += 1;
  }

  toJsonLines(): string {
    return this.frames.map((frame) => JSON.stringify(frame)).join('\n');
  }

  downloadJsonLines(filename = 'stareater_bc_trajectory.jsonl'): void {
    const blob = new Blob([this.toJsonLines()], { type: 'application/x-ndjson' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }
}

interface OrtTensor<Data = Float32Array | BigInt64Array> {
  data: Data;
  dims: readonly number[];
}

interface OrtSession {
  readonly inputNames: readonly string[];
  run(feeds: Record<string, OrtTensor>): Promise<Record<string, OrtTensor<Float32Array>>>;
}

interface OrtModule {
  Tensor: new (type: 'float32' | 'int64', data: Float32Array | BigInt64Array, dims: readonly number[]) => OrtTensor;
  InferenceSession: {
    create(modelUrl: string): Promise<OrtSession>;
  };
}

const INPUTS = ['ego', 'entities', 'status', 'role_id', 'h_in'] as const;
type InputName = (typeof INPUTS)[number];
/** Values in a row of `entities`. */
const COLUMNS = 8;

/** Below 1 the likelier moves are picked more often than the model says. */
const MOVE_TEMPERATURE = 0.5;

/** Draws a move at random, each as likely as the model rates it. */
function pickMove(logits: Float32Array, random: () => number): number {
  const best = Math.max(...logits);
  const weights = Array.from(logits, (logit) => Math.exp((logit - best) / MOVE_TEMPERATURE));
  let left = random() * weights.reduce((sum, weight) => sum + weight, 0);
  const move = weights.findIndex((weight) => (left -= weight) <= 0);
  return Math.max(0, move);
}

export class StarEaterOnnxBot {
  private session: OrtSession | null = null;
  private inputs: readonly InputName[] = [];
  private ort: OrtModule | null = null;
  private readonly hiddenDim: number;
  private readonly random: () => number;
  private hiddenState: Float32Array;
  private role: ShooterRole = 'autopilot';

  constructor(hiddenDim = 256, random: () => number = Math.random) {
    this.hiddenDim = hiddenDim;
    this.random = random;
    this.hiddenState = new Float32Array(hiddenDim);
  }

  setRole(role: ShooterRole): void {
    this.role = role;
  }

  getRole(): ShooterRole {
    return this.role;
  }

  async load(modelUrl: string, ortModule: OrtModule): Promise<void> {
    this.ort = ortModule;
    const session = await ortModule.InferenceSession.create(modelUrl);
    this.inputs = session.inputNames.map((name) => {
      const known = INPUTS.find((input) => input === name);
      if (known === undefined) throw new Error(`The model asks for "${name}", which the game does not know.`);
      return known;
    });
    this.session = session;
    this.resetEpisode();
  }

  isLoaded(): boolean {
    return this.session !== null && this.ort !== null;
  }

  resetEpisode(): void {
    this.hiddenState.fill(0);
  }

  async act(obs: AgentObservation): Promise<AgentAction & { value: number }> {
    const { ort } = this;
    if (!this.session || !ort) {
      throw new Error('StarEaterOnnxBot.load() must be called before act().');
    }

    const feeds = Object.fromEntries(this.inputs.map((name) => [name, this.input(name, obs, ort)]));
    const outputs = await this.session.run(feeds);
    const moveLogits = outputs['move_logits']?.data;
    // Without an answer the ship stands still.
    const bestMove = moveLogits === undefined ? 0 : pickMove(moveLogits, this.random);

    const aimXy = outputs['aim_xy']?.data ?? new Float32Array([1, 0]);
    const on = (name: string): number => ((outputs[name]?.data[0] ?? 0) > 0 ? 1 : 0);
    const value = outputs['value']?.data[0] ?? 0;

    const hOut = outputs['h_out'];
    if (hOut !== undefined) {
      this.hiddenState = new Float32Array(hOut.data);
    }

    return {
      move_dir: bestMove,
      aim_x: aimXy[0] ?? 1,
      aim_y: aimXy[1] ?? 0,
      fire: on('fire_logit'),
      dash: on('dash_logit'),
      ion: on('ion_logit'),
      beam: on('beam_logit'),
      value,
    };
  }

  private input(name: InputName, obs: AgentObservation, { Tensor }: OrtModule): OrtTensor {
    switch (name) {
      case 'ego':
        return new Tensor('float32', Float32Array.from(obs.ego), [1, obs.ego.length]);
      case 'entities': {
        const cells = obs.entities.flatMap((row) => Array.from({ length: COLUMNS }, (_, column) => row[column] ?? 0));
        return new Tensor('float32', Float32Array.from(cells), [1, obs.entities.length, COLUMNS]);
      }
      case 'status':
        return new Tensor('float32', Float32Array.from(obs.status), [1, obs.status.length]);
      case 'role_id':
        return new Tensor('int64', BigInt64Array.of(BigInt(SHOOTER_ROLES.indexOf(this.role))), [1]);
      case 'h_in':
        return new Tensor('float32', this.hiddenState, [1, 1, this.hiddenDim]);
    }
  }
}

export const MOVE_VECTORS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, -1],
  [0.7071, -0.7071],
  [1, 0],
  [0.7071, 0.7071],
  [0, 1],
  [-0.7071, 0.7071],
  [-1, 0],
  [-0.7071, -0.7071],
];

export function snapshotToAgentAction(snap: InputSnapshot, facing: number): AgentAction {
  const mx = snap.moveX;
  const my = snap.moveY;
  let moveDir = 0;
  if (Math.hypot(mx, my) > 0.15) {
    const angle = Math.atan2(my, mx);
    const sector = Math.round(((angle + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4));
    moveDir = (sector % 8) + 1;
  }
  return {
    move_dir: moveDir,
    aim_x: Math.cos(facing),
    aim_y: Math.sin(facing),
    fire: snap.fireHeld ? 1 : 0,
    dash: snap.shieldPressed ? 1 : 0,
    ion: snap.ionPressed ? 1 : 0,
    beam: snap.beamHeld ? 1 : 0,
  };
}

export function agentActionToSnapshot(action: AgentAction): InputSnapshot {
  const vec = MOVE_VECTORS[Math.max(0, Math.min(8, action.move_dir))] ?? [0, 0];
  let moveX = vec[0];
  let moveY = vec[1];
  if (action.move_dir === 0 && action.fire > 0) {
    const aimMag = Math.hypot(action.aim_x, action.aim_y);
    if (aimMag > 0.1) {
      moveX = (action.aim_x / aimMag) * 0.25;
      moveY = (action.aim_y / aimMag) * 0.25;
    }
  }
  return {
    moveX,
    moveY,
    shieldPressed: action.dash > 0,
    ionPressed: (action.ion ?? 0) > 0,
    fireHeld: action.fire > 0,
    beamHeld: (action.beam ?? 0) > 0,
  };
}


/** A wingman turns on its own, so it can fly one way and aim another; it has no Shield to switch on. */
export function agentActionToWingman(action: AgentAction): WingmanControls {
  const [x, y] = MOVE_VECTORS[Math.max(0, Math.min(8, action.move_dir))] ?? [0, 0];
  return {
    move: { x, y },
    look: Math.hypot(action.aim_x, action.aim_y) > 0.1 ? { x: action.aim_x, y: action.aim_y } : null,
    fire: action.fire > 0,
    ion: (action.ion ?? 0) > 0,
    beam: (action.beam ?? 0) > 0,
  };
}

/** What a model would have to answer to fly as these controls do; `facing` is where the ship looks. */
export function wingmanToAgentAction(controls: WingmanControls, facing: number): AgentAction {
  const { move, look, fire, ion, beam } = controls;
  const angle = look === null ? facing : Math.atan2(look.y, look.x);
  return snapshotToAgentAction({ moveX: move.x, moveY: move.y, shieldPressed: false, ionPressed: ion, fireHeld: fire, beamHeld: beam }, angle);
}
