/**
 * Canvas 2D renderer. Sets up the view (scale, letterbox, shake), draws
 * the grid, then hands the frame to its presenters in layer order (guide
 * 8.13): arena (hazards, telegraphs), entities (collectables, enemies),
 * bosses, shots, the player ship, effects, HUD cues and screen overlays.
 * Colour is never the only cue: telegraphs are dashed and hatched, enemy
 * variants carry pips. The renderer and its presenters only read the
 * world; the presentation style changes sprites, never a hitbox.
 */
import { lerp } from '../core/math.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { Body, World } from '../world/types.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import { ArenaPresenter, drawGrid } from './arena-presenter.ts';
import { BossPresenter } from './boss-presenter.ts';
import type { Effects } from './effects.ts';
import { EffectsPresenter } from './effects-presenter.ts';
import { EntityPresenter } from './entity-presenter.ts';
import { HudPresenter } from './hud-presenter.ts';
import type { Presenter } from './presenter.ts';
import { ScreenPresenter } from './screen-presenter.ts';
import { ShipPresenter } from './ship-presenter.ts';
import { ShotPresenter } from './shot-presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';

/** The view before a world exists (the arena size in data/). */
const IDLE_VIEW = { width: 1280, height: 720 };

export class Renderer {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #effects: Effects;
  readonly #presenters: readonly Presenter[];
  readonly #observer: ResizeObserver;
  #time = 0;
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
      new ShotPresenter(sprites),
      new ShipPresenter(sprites, look),
      new EffectsPresenter(effects),
      new HudPresenter(effects),
      new ScreenPresenter(effects),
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
    const w = world?.config.rules.arena.width ?? IDLE_VIEW.width;
    const h = world?.config.rules.arena.height ?? IDLE_VIEW.height;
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
      for (const presenter of this.#presenters) presenter.reset();
      return;
    }
    const at = (b: Body): Vec2 => ({ x: lerp(b.prev.x, b.pos.x, alpha), y: lerp(b.prev.y, b.pos.y, alpha) });
    const frame = { ctx, world, time: this.#time, dt: frameDt, reducedMotion: this.reducedMotion, at };
    for (const presenter of this.#presenters) presenter.draw(frame);
  }
}
