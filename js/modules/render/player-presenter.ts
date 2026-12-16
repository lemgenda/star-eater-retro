/**
 * The player layer: the Ion Pulse ring, then the ship with its thruster
 * flame, its layers and the shield (`player-painter.ts`).
 */
import type { ShipLook } from '../accounts/ship-look.ts';
import type { World } from '../world/types.ts';
import { Exhaust, type ExhaustSource } from './exhaust.ts';
import { PlayerPainter } from './player-painter.ts';
import type { DrawFrame, Presenter } from './presenter.ts';
import { withAlpha } from './ship-module-painter.ts';
import type { SpriteCache } from './sprite-cache.ts';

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

  constructor(sprites: SpriteCache, look: () => ShipLook) {
    this.#painter = new PlayerPainter(sprites, this.#exhaust, look);
    this.#look = look;
    this.#sprites = sprites;
  }

  reset(): void {
    this.#exhaust.clear();
    this.#painter.reset();
  }

  draw(f: DrawFrame, world: World): void {
    this.#exhaust.reducedMotion = f.reducedMotion;
    if (f.dt > 0) this.#exhaust.update(exhaustSource(world, f), f.dt);
    const ctx = f.ctx;
    const pl = world.player;
    const rules = world.config.rules;
    if (pl.lives <= 0) return;
    const p = f.at(pl);
    if (world.powers.ring !== null) {
      // Ion Pulse expands from the ship centre, thickening as it grows and
      // fading during its dissipation. Retro remains a hard pixel-grid ring.
      const ring = world.powers.ring;
      const decal = this.#look().decal ?? '#7fd4ff';
      const progress = Math.max(0, Math.min(1, ring.radius / Math.max(1, ring.maxRadius)));
      const envelope = Math.min(1, progress * 2.2, Math.max(0, (1 - progress) * 2.4));
      const style = this.#sprites.style;
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, ring.radius, 0, Math.PI * 2);
      ctx.strokeStyle = withAlpha(decal, envelope * (style === 'retro' ? 0.9 : 0.72));
      ctx.lineWidth = style === 'retro'
        ? Math.max(1, Math.round(2 + progress * 4))
        : 3 + progress * 8;
      ctx.stroke();
      if (style !== 'retro') {
        ctx.beginPath();
        ctx.arc(p.x, p.y, ring.radius, 0, Math.PI * 2);
        ctx.strokeStyle = withAlpha('#ffffff', envelope * 0.85);
        ctx.lineWidth = Math.max(1, style === 'futuristic' ? 2 + progress * 3 : 1.5 + progress * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    const blinking = pl.sinceHit < rules.player.invulnerability && Math.floor(f.time * 5) % 2 === 0;
    this.#painter.draw(f, world, p, blinking);
  }
}

