/**
 * Keeps the AudioContext running while the game is not paused. Browsers can
 * suspend or interrupt a context on their own (device change, focus loss,
 * power saving); without this the music would stay silent until reload.
 * A resume that the autoplay policy refuses is retried on the next gesture.
 */
import { errorContext, logger } from '../core/logger.ts';

const GESTURES = ['pointerdown', 'keydown', 'touchend'] as const;

export class ContextKeeper {
  readonly #ctx: AudioContext;
  readonly #paused: () => boolean;
  readonly #target: EventTarget | null;
  readonly #onGesture = (): void => {
    this.revive();
  };

  constructor(ctx: AudioContext, paused: () => boolean, target: EventTarget | null) {
    this.#ctx = ctx;
    this.#paused = paused;
    this.#target = target;
    ctx.addEventListener('statechange', () => {
      this.revive();
    });
    for (const type of GESTURES) target?.addEventListener(type, this.#onGesture, { passive: true });
  }

  /** Resumes the context if it stopped while the game is running. */
  revive(): void {
    const state: string = this.#ctx.state;
    if (state === 'running' || state === 'closed' || this.#paused()) return;
    logger.info('audio.revive', { state });
    this.#ctx.resume().catch((error: unknown) => {
      logger.warning('audio.reviveFailed', errorContext(error));
    });
  }

  dispose(): void {
    for (const type of GESTURES) this.#target?.removeEventListener(type, this.#onGesture);
  }
}
