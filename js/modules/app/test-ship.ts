/**
 * The ship a beta tester flies in Survival: the own one, or one with every part
 * at a level from 1 to 10. Kept only while the page is open, so nobody comes
 * back days later to a ship that counts for nothing.
 */
import { TEST_SHIP_MAX } from '../../../shared/test-ships.ts';

export class TestShip {
  readonly #allowed: () => boolean;
  #level: number | null = null;

  /** `allowed`: whether the player on the page may fly test ships now. */
  constructor(allowed: () => boolean) {
    this.#allowed = allowed;
  }

  get allowed(): boolean {
    return this.#allowed();
  }

  /** The level to fly, or null for the own ship. */
  get level(): number | null {
    return this.#allowed() ? this.#level : null;
  }

  /** Back to the own ship. */
  own(): void {
    this.#level = null;
  }

  /** One level up or down; from the own ship up to level 1. */
  step(by: -1 | 1): void {
    this.#level = Math.min(TEST_SHIP_MAX, Math.max(1, (this.#level ?? 0) + by));
  }
}
