/**
 * When something that failed to load may be asked for again: soon after the
 * first failure, then after twice the wait each time, up to `LONGEST_WAIT`. It
 * never gives up, so art comes back when the connection does, and a file that
 * is gone costs two requests a minute instead of one each frame.
 */

const FIRST_WAIT = 250;
const LONGEST_WAIT = 30_000;

export class RetryWait {
  readonly #now: () => number;
  readonly #failures = new Map<string, { readonly count: number; readonly until: number }>();

  /** `now` gives milliseconds of a clock that never goes back. */
  constructor(now: () => number = () => performance.now()) {
    this.#now = now;
  }

  failed(key: string): void {
    const count = (this.#failures.get(key)?.count ?? 0) + 1;
    this.#failures.set(key, { count, until: this.#now() + Math.min(LONGEST_WAIT, FIRST_WAIT * 2 ** (count - 1)) });
  }

  succeeded(key: string): void {
    this.#failures.delete(key);
  }

  /** True when `key` has not failed, or its wait is over. */
  ready(key: string): boolean {
    const failure = this.#failures.get(key);
    return failure === undefined || this.#now() >= failure.until;
  }

  /** Milliseconds until `key` may be asked for again; 0 when it may be now. */
  remaining(key: string): number {
    return Math.max(0, (this.#failures.get(key)?.until ?? 0) - this.#now());
  }

  clear(): void {
    this.#failures.clear();
  }
}
