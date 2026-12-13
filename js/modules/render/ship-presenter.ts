/**
 * The player ship: its exhaust, the Star Power ring, the hull and decal
 * (PlayerPainter) and the shield bubble.
 */
import { isShielded } from '../combat/damage.ts';
import type { World } from '../world/types.ts';
import { Exhaust, type ExhaustSource } from './exhaust.ts';
import { PlayerPainter } from './player-painter.ts';
import { shipLayers } from './ship-layers.ts';
import type { Frame, Presenter } from './presenter.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import type { SpriteCache } from './sprite-cache.ts';

export class ShipPresenter implements Presenter {
  readonly #exhaust = new Exhaust();
  readonly #painter: PlayerPainter;

  constructor(sprites: SpriteCache, look: () => ShipLook) {
    this.#painter = new PlayerPainter(sprites, this.#exhaust, look);
  }

  draw(f: Frame): void {
    this.#exhaust.reducedMotion = f.reducedMotion;
    if (f.dt > 0) this.#exhaust.update(this.#exhaustSource(f), f.dt);
    this.#player(f);
  }

  reset(): void {
    this.#exhaust.clear();
    this.#painter.reset();
  }

  #exhaustSource(f: Frame): ExhaustSource | null {
    const world: World = f.world;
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

  #player(f: Frame): void {
    const { ctx, world } = f;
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
      const variation = shipLayers(world).find((l) => l.id === 'shield')?.variation ?? 0;
      this.#painter.shield(f, p, rules.powerups.shield.radius, left, variation);
    }
  }
}
