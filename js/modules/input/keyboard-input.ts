/** Keyboard source: layout-independent `code` values mapped by bindings. */
import type { Action } from '../persistence/settings.ts';

export interface KeyboardOptions {
  bindings: () => Readonly<Record<Action, readonly string[]>>;
  enabled: () => boolean;
  onAction: (action: 'pause' | 'mute' | 'warp') => void;
}

export class KeyboardInput {
  readonly #down = new Set<string>();
  readonly #edges = new Set<Action>();
  readonly #options: KeyboardOptions;
  readonly #target: EventTarget;

  constructor(target: EventTarget, options: KeyboardOptions) {
    this.#target = target;
    this.#options = options;
    target.addEventListener('keydown', this.#onDown);
    target.addEventListener('keyup', this.#onUp);
    target.addEventListener('blur', this.#onBlur);
  }

  #actionFor(code: string): Action | null {
    const bindings = this.#options.bindings();
    for (const [action, codes] of Object.entries(bindings) as [Action, readonly string[]][]) {
      if (codes.includes(code)) return action;
    }
    return null;
  }

  readonly #onDown = (event: Event): void => {
    if (!(event instanceof KeyboardEvent) || !this.#options.enabled()) return;
    const action = this.#actionFor(event.code);
    if (action === null) return;
    event.preventDefault();
    if (!event.repeat && !this.#down.has(event.code)) this.#edges.add(action);
    this.#down.add(event.code);
    if (!event.repeat && (action === 'pause' || action === 'mute' || action === 'warp')) this.#options.onAction(action);
  };

  readonly #onUp = (event: Event): void => {
    if (event instanceof KeyboardEvent) this.#down.delete(event.code);
  };

  readonly #onBlur = (): void => {
    this.#down.clear();
  };

  held(action: Action): boolean {
    const codes = this.#options.bindings()[action];
    return codes.some((c) => this.#down.has(c));
  }

  /** Returns and clears an edge press. */
  takeEdge(action: Action): boolean {
    return this.#edges.delete(action);
  }

  reset(): void {
    this.#down.clear();
    this.#edges.clear();
  }

  dispose(): void {
    this.#target.removeEventListener('keydown', this.#onDown);
    this.#target.removeEventListener('keyup', this.#onUp);
    this.#target.removeEventListener('blur', this.#onBlur);
  }
}
