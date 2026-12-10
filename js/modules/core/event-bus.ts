/** Typed publish/subscribe bus with an in-tick queue. */
type Listener<P> = (payload: P) => void;

export class EventBus<E extends object> {
  readonly #listeners = new Map<keyof E, Set<Listener<never>>>();
  readonly #queue: { type: keyof E; payload: unknown }[] = [];

  on<K extends keyof E>(type: K, listener: Listener<E[K]>): () => void {
    let set = this.#listeners.get(type);
    if (set === undefined) {
      set = new Set();
      this.#listeners.set(type, set);
    }
    const stored = listener as Listener<never>;
    set.add(stored);
    return () => {
      set.delete(stored);
    };
  }

  /** Dispatch immediately. */
  emit<K extends keyof E>(type: K, payload: E[K]): void {
    const set = this.#listeners.get(type);
    if (set === undefined) return;
    for (const listener of set) {
      (listener as Listener<E[K]>)(payload);
    }
  }

  /** Queue for dispatch at the next flush (used inside a simulation tick). */
  enqueue<K extends keyof E>(type: K, payload: E[K]): void {
    this.#queue.push({ type, payload });
  }

  get pending(): number {
    return this.#queue.length;
  }

  flush(): void {
    const items = this.#queue.splice(0, this.#queue.length);
    for (const item of items) {
      this.emit(item.type, item.payload as E[keyof E]);
    }
  }

  clear(): void {
    this.#listeners.clear();
    this.#queue.length = 0;
  }
}
