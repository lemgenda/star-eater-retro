import { logger } from './logger.ts';

export class IllegalTransitionError extends Error {
  constructor(from: string, to: string) {
    super(`Illegal transition ${from} -> ${to}`);
    this.name = 'IllegalTransitionError';
  }
}

/** Finite state machine over a string union with an explicit transition table. */
export class StateMachine<S extends string> {
  #state: S;
  readonly #table: Readonly<Record<S, readonly S[]>>;
  readonly #listeners = new Set<(from: S, to: S) => void>();

  constructor(initial: S, table: Readonly<Record<S, readonly S[]>>) {
    this.#state = initial;
    this.#table = table;
  }

  get state(): S {
    return this.#state;
  }

  can(to: S): boolean {
    return this.#table[this.#state].includes(to);
  }

  transition(to: S): void {
    const from = this.#state;
    if (!this.can(to)) {
      const error = new IllegalTransitionError(from, to);
      logger.error('state.illegalTransition', { from, to });
      throw error;
    }
    this.#state = to;
    for (const listener of this.#listeners) listener(from, to);
  }

  onChange(listener: (from: S, to: S) => void): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }
}
