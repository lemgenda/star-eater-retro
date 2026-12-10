/** Seeded pseudo random number generator (mulberry32). */
export interface WeightedEntry<T> {
  readonly value: T;
  readonly weight: number;
}

export class Rng {
  #state: number;

  constructor(seed: number) {
    this.#state = seed >>> 0;
  }

  get state(): number {
    return this.#state;
  }

  /** Float in [0, 1). */
  float(): number {
    this.#state = (this.#state + 0x6d2b79f5) >>> 0;
    let t = this.#state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.float();
  }

  /** Integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    return min + Math.floor(this.float() * (max - min + 1));
  }

  chance(p: number): boolean {
    return this.float() < p;
  }

  pick<T>(items: readonly T[]): T {
    const item = items[Math.floor(this.float() * items.length)];
    if (item === undefined) throw new RangeError('Rng.pick on empty array');
    return item;
  }

  weighted<T>(entries: readonly WeightedEntry<T>[]): T {
    const total = entries.reduce((sum, e) => sum + Math.max(0, e.weight), 0);
    if (total <= 0) throw new RangeError('Rng.weighted needs a positive weight');
    let roll = this.float() * total;
    for (const entry of entries) {
      roll -= Math.max(0, entry.weight);
      if (roll < 0) return entry.value;
    }
    const last = entries.at(-1);
    if (last === undefined) throw new RangeError('Rng.weighted on empty array');
    return last.value;
  }
}

/** Seed from a non-simulation source (UI layer only). */
export const randomSeed = (): number =>
  crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
