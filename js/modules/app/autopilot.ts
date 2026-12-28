/**
 * The AI autopilot (F9): a trained model flies the ship. It is a tool for
 * training and exists only on the development server; `main.ts` leaves it out
 * of the published site, so no score on the boards is flown by it.
 */
import { type AgentAction, agentActionToSnapshot, type StarEaterOnnxBot } from '../../ai-agent-bridge.ts';
import { extractWorldObservation } from '../ai/world-view.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { InputSnapshot, World } from '../world/types.ts';

type Bot = Pick<StarEaterOnnxBot, 'act' | 'isLoaded' | 'resetEpisode' | 'setRole'>;

export class Autopilot {
  readonly #bot: Bot;
  readonly #loadModel: () => Promise<void>;
  #enabled = false;
  #loading = false;
  /** True while the model works on an answer; the last one holds until then. */
  #thinking = false;
  #last: AgentAction | null = null;

  /** `loadModel` gives the bot its model; it is called when the autopilot is first switched on. */
  constructor(bot: Bot, loadModel: () => Promise<void>) {
    this.#bot = bot;
    this.#loadModel = loadModel;
  }

  toggle(): void {
    this.set(!this.#enabled);
  }

  set(enabled: boolean): void {
    this.#enabled = enabled;
    this.#bot.resetEpisode();
    this.#last = null;
    if (enabled) this.#load();
    logger.info('ai.autopilot.toggled', { enabled });
  }

  /** The input for this step: the model's once it has answered, else the player's. */
  drive(world: World, player: InputSnapshot): InputSnapshot {
    if (!this.#enabled || !this.#bot.isLoaded()) return player;
    if (!this.#thinking) {
      this.#thinking = true;
      this.#bot.setRole(world.run.mode === 'campaign' ? 'campaign' : 'autopilot');
      this.#bot.act(extractWorldObservation(world)).then(
        (action) => {
          this.#thinking = false;
          this.#last = action;
        },
        (error: unknown) => {
          this.#thinking = false;
          logger.warning('ai.autopilot.actFailed', errorContext(error));
        },
      );
    }
    return this.#last === null ? player : agentActionToSnapshot(this.#last);
  }

  /** A failed load can be tried again by switching the autopilot on again. */
  #load(): void {
    if (this.#loading || this.#bot.isLoaded()) return;
    this.#loading = true;
    this.#loadModel().then(
      () => {
        this.#loading = false;
        logger.info('ai.autopilot.loaded', {});
      },
      (error: unknown) => {
        this.#loading = false;
        logger.warning('ai.autopilot.loadFailed', errorContext(error));
      },
    );
  }
}
