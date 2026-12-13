/**
 * Canvas 2D renderer: scales the arena to the canvas, then runs the
 * presenters back to front (guide 8.13, spec 20.1): arena (hazards,
 * telegraphs, radar), entities (collectables, enemies), bosses, fire
 * (projectiles, player weapons), player, overlay (effects, cues, tints).
 * Rendering only reads the world; a presentation style changes the art a
 * presenter draws, never what the simulation does.
 */
import { lerp } from '../core/math.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import type { Body, World } from '../world/types.ts';
import { ArenaPresenter, drawGrid } from './arena-presenter.ts';
import { BossPresenter } from './boss-presenter.ts';
import type { Effects } from './effects.ts';
import { EntityPresenter } from './entity-presenter.ts';
import { FirePresenter } from './fire-presenter.ts';
import { OverlayPresenter } from './overlay-presenter.ts';
import { PlayerPresenter } from './player-presenter.ts';
import type { DrawFrame, Presenter } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';

export class Renderer {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #effects: Effects;
  readonly #presenters: readonly Presenter[];
  readonly #observer: ResizeObserver;
  #time = 0;

  /** Set from the Reduce motion setting. */
  reducedMotion = false;

  constructor(canvas: HTMLCanvasElement, sprites: SpriteCache, effects: Effects, look: () => ShipLook) {
    const ctx = canvas.getContext('2d');
    if (ctx === null) throw new Error('Canvas 2D is not available');
    this.#canvas = canvas;
    this.#ctx = ctx;
    this.#effects = effects;
    this.#presenters = [
      new ArenaPresenter(),
      new EntityPresenter(sprites),
      new BossPresenter(sprites, effects),
      new FirePresenter(sprites, look),
      new PlayerPresenter(sprites, look),
      new OverlayPresenter(effects),
    ];
    this.#observer = new ResizeObserver(() => {
      this.#resize();
    });
    this.#observer.observe(canvas);
    this.#resize();
  }

  #resize(): void {
    const dpr = globalThis.devicePixelRatio || 1;
    const rect = this.#canvas.getBoundingClientRect();
    this.#canvas.width = Math.max(1, Math.round(rect.width * dpr));
    this.#canvas.height = Math.max(1, Math.round(rect.height * dpr));
  }

  dispose(): void {
    this.#observer.disconnect();
  }

  render(world: World | null, alpha: number, frameDt: number): void {
    this.#time += frameDt;
    this.#effects.update(frameDt);
    const ctx = this.#ctx;
    const w = world?.config.rules.arena.width ?? 1280;
    const h = world?.config.rules.arena.height ?? 720;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
    const s = Math.min(this.#canvas.width / w, this.#canvas.height / h);
    const ox = (this.#canvas.width - w * s) / 2;
    const oy = (this.#canvas.height - h * s) / 2;
    let sx = 0;
    let sy = 0;
    if (this.#effects.shake > 0 && !this.reducedMotion) {
      sx = (Math.random() * 2 - 1) * 10 * this.#effects.shake;
      sy = (Math.random() * 2 - 1) * 10 * this.#effects.shake;
    }
    ctx.setTransform(s, 0, 0, s, ox + sx * s, oy + sy * s);
    drawGrid(ctx, w, h);
    if (world === null) {
      for (const presenter of this.#presenters) presenter.reset?.();
      return;
    }
    const frame: DrawFrame = {
      ctx,
      time: this.#time,
      dt: frameDt,
      reducedMotion: this.reducedMotion,
      at: (b: Body): Vec2 => ({ x: lerp(b.prev.x, b.pos.x, alpha), y: lerp(b.prev.y, b.pos.y, alpha) }),
      width: w,
      height: h,
    };
    for (const presenter of this.#presenters) presenter.draw(frame, world);
  }
}
