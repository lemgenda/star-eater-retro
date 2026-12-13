/**
 * The player layer: the Ion Pulse ring, the ship with its thruster flame,
 * and the shield.
 */
import { isShielded } from '../combat/damage.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import type { World } from '../world/types.ts';
import { Exhaust, type ExhaustSource } from './exhaust.ts';
import { PlayerPainter } from './player-painter.ts';
import type { DrawFrame, Presenter } from './presenter.ts';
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

  constructor(sprites: SpriteCache, look: () => ShipLook) {
    this.#painter = new PlayerPainter(sprites, this.#exhaust, look);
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
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, world.powers.ring.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    const blinking = pl.sinceHit < rules.player.invulnerability && Math.floor(f.time * 5) % 2 === 0;
    this.#painter.draw(f, world, p, blinking);
    if (isShielded(world)) {
      const shield = world.powers.shield;
      const left = shield.status === 'active' ? shield.remaining : Infinity;
      this.#painter.shield(f, p, rules.powerups.shield.radius, left);
    }
  }
}

