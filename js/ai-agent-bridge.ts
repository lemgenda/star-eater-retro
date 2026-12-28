/**
 * Browser-side Behavioral Cloning (BC) trajectory recorder and live
 * onnxruntime-web recurrent bot runner for StarEaterRetro.
 *
 * Matches the stateless ONNX signature exported by ShooterAgentOnnxWrapper:
 *   Inputs:  ego [1, 16], entities [1, 32, 8], h_in [1, 1, 256]
 *   Outputs: move_logits [1, 9], aim_xy [1, 2], fire_logit [1, 1],
 *            dash_logit [1, 1], value [1, 1], h_out [1, 1, 256]
 */

import type { AgentObservation } from './modules/ai/world-view.ts';
import type { InputSnapshot } from './modules/world/types.ts';

export const SHOOTER_ROLES = ['campaign', 'autopilot', 'shepherd', 'ant', 'hunter', 'assassin', 'admiral'] as const;
export type ShooterRole = (typeof SHOOTER_ROLES)[number];

export interface AgentAction {
  move_dir: number;
  aim_x: number;
  aim_y: number;
  fire: number;
  /** The Shield. */
  dash: number;
  /** The Ion Pulse and the Nose Beam; the present model does not use them. */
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

interface OrtTensor {
  data: Float32Array;
  dims: readonly number[];
}

interface OrtSession {
  run(feeds: Record<string, OrtTensor>): Promise<Record<string, OrtTensor>>;
}

interface OrtModule {
  Tensor: new (type: 'float32', data: Float32Array, dims: readonly number[]) => OrtTensor;
  InferenceSession: {
    create(modelUrl: string): Promise<OrtSession>;
  };
}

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
    this.session = await ortModule.InferenceSession.create(modelUrl);
    this.resetEpisode();
  }

  isLoaded(): boolean {
    return this.session !== null && this.ort !== null;
  }

  resetEpisode(): void {
    this.hiddenState.fill(0);
  }

  async act(obs: AgentObservation): Promise<AgentAction & { value: number }> {
    if (!this.session || !this.ort) {
      throw new Error('StarEaterOnnxBot.load() must be called before act().');
    }

    const egoData = Float32Array.from(obs.ego);
    const entFlat = new Float32Array(obs.entities.length * 8);
    for (let i = 0; i < obs.entities.length; i += 1) {
      const row = obs.entities[i];
      if (row === undefined) continue;
      for (let j = 0; j < 8; j += 1) {
        entFlat[i * 8 + j] = row[j] ?? 0;
      }
    }
    const feeds: Record<string, OrtTensor> = {
      ego: new this.ort.Tensor('float32', egoData, [1, egoData.length]),
      entities: new this.ort.Tensor('float32', entFlat, [1, obs.entities.length, 8]),
      h_in: new this.ort.Tensor('float32', this.hiddenState, [1, 1, this.hiddenDim]),
    };

    const outputs = await this.session.run(feeds);
    const moveLogits = outputs['move_logits']?.data;
    // Without an answer the ship stands still.
    const bestMove = moveLogits === undefined ? 0 : pickMove(moveLogits, this.random);

    const aimXy = outputs['aim_xy']?.data ?? new Float32Array([1, 0]);
    const fire = (outputs['fire_logit']?.data[0] ?? 0) > 0 ? 1 : 0;
    const dash = (outputs['dash_logit']?.data[0] ?? 0) > 0 ? 1 : 0;
    const value = outputs['value']?.data[0] ?? 0;

    const hOut = outputs['h_out'];
    if (hOut !== undefined) {
      this.hiddenState = new Float32Array(hOut.data);
    }

    return {
      move_dir: bestMove,
      aim_x: aimXy[0] ?? 1,
      aim_y: aimXy[1] ?? 0,
      fire,
      dash,
      value,
    };
  }
}

const MOVE_VECTORS: readonly (readonly [number, number])[] = [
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
    dash: snap.shieldPressed || snap.ionPressed ? 1 : 0,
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

