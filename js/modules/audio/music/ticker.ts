/**
 * Periodic tick sources for the music scheduler. The worker ticker keeps
 * time when main-thread timers are throttled; the interval ticker is the
 * fallback where workers are unavailable or fail to start.
 */
import { logger } from '../../core/logger.ts';

export interface Ticker {
  start(onTick: () => void): void;
  stop(): void;
}

export class IntervalTicker implements Ticker {
  readonly #ms: number;
  #timer: ReturnType<typeof setInterval> | null = null;

  constructor(ms: number) {
    this.#ms = ms;
  }

  start(onTick: () => void): void {
    this.stop();
    this.#timer = setInterval(onTick, this.#ms);
  }

  stop(): void {
    if (this.#timer !== null) clearInterval(this.#timer);
    this.#timer = null;
  }
}

export class WorkerTicker implements Ticker {
  readonly #ms: number;
  readonly #fallback: IntervalTicker;
  #worker: Worker | null;
  #onTick: (() => void) | null = null;

  constructor(ms: number, worker: Worker) {
    this.#ms = ms;
    this.#fallback = new IntervalTicker(ms);
    this.#worker = worker;
    worker.addEventListener('message', () => {
      this.#onTick?.();
    });
    worker.addEventListener('error', (event) => {
      logger.warning('audio.tickWorkerFailed', { message: event.message });
      this.#worker?.terminate();
      this.#worker = null;
      if (this.#onTick !== null) this.#fallback.start(this.#onTick);
    });
  }

  start(onTick: () => void): void {
    this.#onTick = onTick;
    if (this.#worker === null) this.#fallback.start(onTick);
    else this.#worker.postMessage(this.#ms);
  }

  stop(): void {
    this.#onTick = null;
    this.#worker?.postMessage(0);
    this.#fallback.stop();
  }
}

/** A worker ticker where the browser supports module workers, else an interval ticker. */
export function createTicker(ms: number): Ticker {
  if (typeof Worker === 'undefined') return new IntervalTicker(ms);
  try {
    return new WorkerTicker(ms, new Worker(new URL('./tick-worker.ts', import.meta.url), { type: 'module' }));
  } catch (error) {
    if (!(error instanceof DOMException || error instanceof TypeError)) throw error;
    logger.warning('audio.tickWorkerUnavailable', { message: error.message });
    return new IntervalTicker(ms);
  }
}
