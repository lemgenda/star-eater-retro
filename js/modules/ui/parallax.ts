/** Feeds ship position into the shared CSS starfield and builds Futuristic level backdrops. */
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import { createFuturisticBackground } from '../../../shared/futuristic-background.ts';
import type { World } from '../world/types.ts';

const STEP = 0.004;

export class Parallax {
  readonly #root: HTMLElement;
  readonly #defaultChildren: readonly Node[];
  #x = 0;
  #y = 0;
  #style: VisualStyleId | null = null;
  #level: number | null = null;

  constructor(root: HTMLElement) {
    this.#root = root;
    this.#defaultChildren = [...root.childNodes];
  }

  update(world: World | null): void {
    const style = this.#root.ownerDocument.body.dataset['style'];
    const nextStyle: VisualStyleId = style === 'modern' || style === 'futuristic' ? style : 'retro';
    if (nextStyle !== this.#style) {
      this.#style = nextStyle;
      this.#level = null;
      if (nextStyle !== 'futuristic') this.#restoreDefault();
    }
    if (world === null) {
      this.#level = null;
      if (nextStyle === 'futuristic') this.#restoreDefault();
      return;
    }
    if (nextStyle === 'futuristic' && world.run.level !== this.#level) {
      this.#renderFuturisticLevel();
      this.#level = world.run.level;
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

  #renderFuturisticLevel(): void {
    const document = this.#root.ownerDocument;
    const tiles = createFuturisticBackground();
    const nodes = tiles.map((tile, index) => {
      const base = document.createElement('div');
      base.className = 'futuristic-bg-tile';
      base.dataset['tile'] = String(index);
      base.style.setProperty('--tile-base', `url("${tile.base}")`);
      const stars = document.createElement('div');
      stars.className = 'futuristic-bg-layer futuristic-bg-stars';
      stars.style.setProperty('--tile-layer', `url("${tile.stars}")`);
      base.append(stars);
      if (tile.gas !== null) {
        const gas = document.createElement('div');
        gas.className = 'futuristic-bg-layer futuristic-bg-gas';
        gas.style.setProperty('--tile-layer', `url("${tile.gas}")`);
        base.append(gas);
      }
      if (tile.galaxy !== null) {
        const galaxy = document.createElement('div');
        galaxy.className = 'futuristic-bg-layer futuristic-bg-galaxy';
        galaxy.style.setProperty('--tile-layer', `url("${tile.galaxy}")`);
        base.append(galaxy);
      }
      return base;
    });
    this.#root.replaceChildren(...nodes);
  }

  #restoreDefault(): void {
    this.#root.replaceChildren(...this.#defaultChildren);
  }
}
