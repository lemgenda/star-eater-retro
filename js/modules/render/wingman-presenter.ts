/**
 * The wingmen of Survival, right behind the player's ship. A ring in the
 * colour of the role marks a friend; its bright arc is the time left. Modern
 * and Retro draw ships from the hangar, Futuristic its prepared pictures.
 */
import { WINGMAN_ROLES, type WingmanRole } from '../config/wingmen-schema.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { RetryWait } from '../core/retry-wait.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { WingmanState, World } from '../world/types.ts';
import { drawNoseUp } from './nose-up.ts';
import type { DrawFrame, Presenter } from './presenter.ts';
import { drawNozzle } from './ship-light-painter.ts';
import type { SpriteCache } from './sprite-cache.ts';
import { WINGMAN_SCALE, wingmanColour, wingmanSprite } from './wingman-look.ts';
import type { WingmanPictures } from './wingman-pictures.ts';

/** Radius of the ring in lengths of the wingman. */
const RING = 0.72;
const RING_REST = 0.27;
/** Flame pictures per second. */
const FLICKER_FPS = 12;

export class WingmanPresenter implements Presenter {
  readonly #sprites: SpriteCache;
  readonly #repaint: () => void;
  readonly #retry = new RetryWait();
  #pictures: WingmanPictures | null = null;
  #asked = false;

  /** `repaint` asks for a frame when a picture has loaded. */
  constructor(sprites: SpriteCache, repaint: () => void) {
    this.#sprites = sprites;
    this.#repaint = repaint;
  }

  draw(f: DrawFrame, world: World): void {
    // Survival alone calls wingmen; their pictures are there before the first one is.
    if (world.run.mode === 'endless' && this.#sprites.style === 'futuristic') for (const role of WINGMAN_ROLES) this.#sprites.image(wingmanSprite(role));
    const { ship, roles } = world.config.wingmen;
    const size = world.config.rules.player.size * WINGMAN_SCALE;
    for (const w of world.wingmen) {
      if (w.dead) continue;
      const at = f.at(w);
      f.ctx.save();
      if (w.leaving > 0) f.ctx.globalAlpha = Math.min(1, w.leaving / ship.leaveSeconds);
      else this.#ring(f.ctx, w, at, size * RING, w.left / roles[w.role].seconds);
      this.#ship(f, w, at, size);
      f.ctx.restore();
    }
  }

  #ring(ctx: CanvasRenderingContext2D, w: WingmanState, at: Vec2, radius: number, left: number): void {
    ctx.save();
    ctx.strokeStyle = wingmanColour(w.role);
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = RING_REST;
    ctx.beginPath();
    ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(at.x, at.y, radius, -Math.PI / 2, Math.PI * (2 * Math.min(1, Math.max(0, left)) - 0.5));
    ctx.stroke();
    ctx.restore();
  }

  #ship(f: DrawFrame, w: WingmanState, at: Vec2, size: number): void {
    const { ctx } = f;
    const { style } = this.#sprites;
    const image = style === 'futuristic' ? this.#sprites.image(wingmanSprite(w.role)) : null;
    const drawn = style === 'futuristic' ? null : this.#drawn(w.role, style, f);
    if (style === 'futuristic') drawNozzle(f, at, w.facing, Math.min(1, Math.hypot(w.vel.x, w.vel.y) / f.width * 4), size);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(w.facing);
    if (drawn !== null) drawNoseUp(ctx, drawn, size);
    else if (image !== null) {
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(image, -size / 2, -size / 2, size, size);
    } else {
      const plain = this.#sprites.get('player-avatar', wingmanColour(w.role), size);
      if (plain !== null) ctx.drawImage(plain, -size / 2, -size / 2, size, size);
    }
    ctx.restore();
  }

  #drawn(role: WingmanRole, style: 'modern' | 'retro', f: DrawFrame): ReturnType<WingmanPictures['get']> {
    if (!this.#asked && this.#retry.ready('pictures')) {
      this.#asked = true;
      detach(this.#load(), 'wingmen.picturesLoadRejected');
    }
    const shortFlame = !f.reducedMotion && Math.floor(f.time * FLICKER_FPS) % 2 === 1;
    return this.#pictures?.get(role, style, shortFlame) ?? this.#pictures?.get(role, style, !shortFlame) ?? null;
  }

  async #load(): Promise<void> {
    try {
      const { WingmanPictures: Pictures } = await import('./wingman-pictures.ts');
      this.#pictures = new Pictures(this.#repaint);
      this.#repaint();
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      this.#retry.failed('pictures');
      this.#asked = false;
      logger.warning('wingmen.picturesLoadFailed', errorContext(error));
    }
  }
}
