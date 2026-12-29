/**
 * Keys for training the AI: F8 records the player's flight as a file, F9 lets
 * the trained model fly. `main.ts` builds them only on the development server,
 * so nobody starts a recording by accident on the published site.
 */
import { snapshotToAgentAction, StarEaterBcRecorder, StarEaterOnnxBot } from '../../ai-agent-bridge.ts';
import { extractWorldObservation } from '../ai/world-view.ts';
import { logger } from '../core/logger.ts';
import type { InputSnapshot, World } from '../world/types.ts';
import { Autopilot } from './autopilot.ts';

/** What one point of the score is worth in the recording. */
const REWARD_PER_POINT = 0.01;

/** The autopilot with its trained model. Relative address: the site lies in a folder of its host. */
export function modelAutopilot(): Autopilot {
  const bot = new StarEaterOnnxBot(256);
  return new Autopilot(bot, async () => {
    const ort = await import('onnxruntime-web');
    await bot.load('./models/shooter_agent_gru.onnx', ort as unknown as Parameters<StarEaterOnnxBot['load']>[1]);
  });
}

export class TrainingTools {
  readonly recorder = new StarEaterBcRecorder();
  readonly #autopilot: Pick<Autopilot, 'toggle' | 'set' | 'drive'>;
  readonly #score: () => number;
  #lastScore = 0;

  constructor(autopilot: Pick<Autopilot, 'toggle' | 'set' | 'drive'>, score: () => number) {
    this.#autopilot = autopilot;
    this.#score = score;
  }

  press(key: string): void {
    if (key === 'F8') this.#toggleRecording();
    else if (key === 'F9') this.#autopilot.toggle();
  }

  setAutopilot(enabled: boolean): void {
    this.#autopilot.set(enabled);
  }

  /** The input for this step, by the player or the model, and its place in the recording. */
  drive(world: World, player: InputSnapshot): InputSnapshot {
    const input = this.#autopilot.drive(world, player);
    if (this.recorder.isRecording()) {
      const gained = world.run.score - this.#lastScore;
      this.#lastScore = world.run.score;
      this.recorder.record(extractWorldObservation(world), snapshotToAgentAction(input, world.player.facing), gained * REWARD_PER_POINT, false);
    }
    return input;
  }

  #toggleRecording(): void {
    if (this.recorder.isRecording()) {
      this.recorder.stop();
      this.recorder.downloadJsonLines();
      logger.info('ai.bc.stopped', { frames: this.recorder.getFrameCount() });
      return;
    }
    this.recorder.start();
    this.#lastScore = this.#score();
    logger.info('ai.bc.started', {});
  }
}
