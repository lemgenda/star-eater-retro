/** Feeds ship movement to the starfield and regenerates Futuristic scenery per level. */
import type { World } from '../world/types.ts';
import { generateFuturisticBackground } from './futuristic-background.ts';

const STEP = 0.004;
const FUTURISTIC_TILE_ROOT = 'assets/images/styles/futuristic/background/tiled/';

export class Parallax {
  readonly #root: HTMLElement;
  #x = 0;
  #y = 0;
  #scene: HTMLDivElement | null = null;
  #sceneLevel = -1;
  #lastTick = -1;

  constructor(root: HTMLElement) {
    this.#root = root;
  }

  update(world: World | null): void {
    if (world === null) {
      this.#sceneLevel = -1;
      this.#lastTick = -1;
      if (this.#scene !== null) this.#scene.hidden = true;
      return;
    }
    const newRun = this.#lastTick >= 0 && world.tick < this.#lastTick;
    this.#lastTick = world.tick;
    if (newRun) this.#sceneLevel = -1;
    const style = this.#root.ownerDocument.body.dataset['style'];
    if (style === 'futuristic') {
      if (this.#scene !== null) this.#scene.hidden = false;
      if (this.#sceneLevel !== world.run.level) this.#showFuturisticScene(world.run.level, world.rng.state);
    } else if (this.#scene !== null) {
      this.#scene.hidden = true;
    }

    const { width, height } = world.config.rules.arena;
    const x = (world.player.pos.x / width) * 2 - 1;
    const y = (world.player.pos.y / height) * 2 - 1;
    if (Math.abs(x - this.#x) < STEP && Math.abs(y - this.#y) < STEP) return;
    this.#x = x;
    this.#y = y;
    this.#root.style.setProperty('--px', x.toFixed(3));
    this.#root.style.setProperty('--py', y.toFixed(3));
  }

  #showFuturisticScene(level: number, seed: number): void {
    if (this.#scene === null) {
      this.#scene = this.#root.ownerDocument.createElement('div');
      this.#scene.className = 'futuristic-background';
      this.#scene.setAttribute('aria-hidden', 'true');
      this.#root.prepend(this.#scene);
    }
    this.#scene.hidden = false;
    if (this.#sceneLevel === level) return;
    this.#sceneLevel = level;
    this.#scene.dataset['level'] = String(level);
    this.#scene.dataset['seed'] = String(seed);

    const tiles = generateFuturisticBackground(level, seed);
    this.#scene.replaceChildren(...tiles.map((tile) => {
      const element = this.#root.ownerDocument.createElement('div');
      element.className = 'futuristic-background-tile';
      element.style.backgroundImage = this.#asset(tile.base);
      element.append(
        this.#layer('stars', tile.stars),
        ...(tile.gasses === null ? [] : [this.#layer('gasses', tile.gasses)]),
        ...(tile.galaxyObjects === null ? [] : [this.#layer('galaxy-objects', tile.galaxyObjects)]),
      );
      return element;
    }));
  }

  #layer(name: 'stars' | 'gasses' | 'galaxy-objects', file: string): HTMLSpanElement {
    const layer = this.#root.ownerDocument.createElement('span');
    layer.className = `futuristic-background-layer futuristic-background-layer-${name}`;
    layer.style.backgroundImage = this.#asset(file);
    return layer;
  }

  #asset(file: string): string {
    return `url("${FUTURISTIC_TILE_ROOT}${file}")`;
  }
}
