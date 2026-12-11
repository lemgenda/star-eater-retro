/** Feeds the ship's position to the CSS starfield as --px and --py (-1 to 1). */
import type { World } from '../world/types.ts';

const STEP = 0.004;

export class Parallax {
  readonly #root: HTMLElement;
  #x = 0;
  #y = 0;

  constructor(root: HTMLElement) {
    this.#root = root;
  }

  update(world: World | null): void {
    if (world === null) return;
    const { width, height } = world.config.rules.arena;
    const x = (world.player.pos.x / width) * 2 - 1;
    const y = (world.player.pos.y / height) * 2 - 1;
    if (Math.abs(x - this.#x) < STEP && Math.abs(y - this.#y) < STEP) return;
    this.#x = x;
    this.#y = y;
    this.#root.style.setProperty('--px', x.toFixed(3));
    this.#root.style.setProperty('--py', y.toFixed(3));
  }
}
