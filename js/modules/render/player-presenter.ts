/**
 * The player layer: the Ion Pulse ring, then the ship with its thruster
 * flame, its layers and the shield (`player-painter.ts`). In Modern the
 * ring belongs to the SVG layer (`modern-effects-layer.ts`).
 */
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import { drawnWeapons, type ShipLook } from '../accounts/ship-look.ts';
import type { World } from '../world/types.ts';
import { Exhaust, type ExhaustSource } from './exhaust.ts';
import { drawPlayerBurstArt } from './player-fire-art.ts';
import { PlayerPainter } from './player-painter.ts';
import type { DrawFrame, Presenter } from './presenter.ts';
import { ION_COLOUR, ionPulseRing, isBlinking } from './ship-module-painter.ts';
import type { SpriteCache } from './sprite-cache.ts';

/** Each spark in the page is an element, and the ship's picture has flames of its own. */
const PAGE_SPARKS = 0.3;

function exhaustSource(world: World, f: DrawFrame): ExhaustSource | null {
  const pl = world.player;
  if (pl.lives <= 0 || world.flow.phase === 'gameOver' || world.flow.phase === 'victory') return null;
  return {
    pos: f.at(pl),
    vel: pl.vel,
    facing: pl.facing,
    thrust: pl.thrust,
    nozzle: world.config.rules.player.size * 0.42,
    gravity: world.config.rules.physics.gravity,
  };
}

export class PlayerPresenter implements Presenter {
  readonly #exhaust = new Exhaust();
  readonly #painter: PlayerPainter;
  readonly #look: () => ShipLook;
  readonly #sprites: SpriteCache;

  readonly #inPage: () => boolean;

  /** `repaint` asks for a frame when a ship picture has loaded; `inPage` is true while the page shows the effects of the ship. */
  constructor(sprites: SpriteCache, look: () => ShipLook, repaint: () => void, inPage: () => boolean) {
    this.#painter = new PlayerPainter(sprites, this.#exhaust, look, repaint, inPage);
    this.#inPage = inPage;
    this.#look = look;
    this.#sprites = sprites;
  }

  /** The sparks behind the ship. */
  get exhaust(): Exhaust {
    return this.#exhaust;
  }

  /** Loads the pictures of the ship in `style` before it is drawn. */
  prepare(style: VisualStyleId): Promise<void> {
    return this.#painter.prepare(style);
  }

  reset(): void {
    this.#exhaust.clear();
    this.#painter.reset();
  }

  draw(f: DrawFrame, world: World): void {
    this.#exhaust.reducedMotion = f.reducedMotion;
    this.#exhaust.density = this.#inPage() ? PAGE_SPARKS : 1;
    if (f.dt > 0) this.#exhaust.update(exhaustSource(world, f), f.dt);
    const ctx = f.ctx;
    const pl = world.player;
    if (pl.lives <= 0) return;
    const p = f.at(pl);
    if (world.powers.ring !== null && this.#sprites.style !== 'modern') {
      const ring = world.powers.ring;
      const { ion } = drawnWeapons(this.#look(), this.#sprites.style);
      const drawn = this.#sprites.style === 'futuristic' && drawPlayerBurstArt(ctx, this.#sprites, ion.effect, ring.origin, ring.radius, ring.maxRadius, f.reducedMotion);
      if (!drawn) ionPulseRing(ctx, ring.origin, ring.radius, ring.maxRadius, ion.colour ?? ION_COLOUR, this.#sprites.style);
    }
    this.#painter.draw(f, world, p, isBlinking(world, f.time));
  }
}

