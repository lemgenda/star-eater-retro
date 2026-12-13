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

  constructor(sprites: SpriteCache, look: () => ShipLook) {
    this.#painter = new PlayerPainter(sprites, this.#exhaust, look);
    this.#look = look;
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
      // The Ion Pulse ring: a decal-coloured glow under its fixed white line (D-15).
      const decal = this.#look().decal;
      ctx.beginPath();
      ctx.arc(p.x, p.y, world.powers.ring.radius, 0, Math.PI * 2);
      if (decal !== null) {
        ctx.strokeStyle = withAlpha(decal, 0.5);
        ctx.lineWidth = 10;
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    const blinking = pl.sinceHit < rules.player.invulnerability && Math.floor(f.time * 5) % 2 === 0;
    this.#painter.draw(f, world, p, blinking);
  }
}

