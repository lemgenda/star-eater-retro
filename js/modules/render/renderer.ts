/**
 * Canvas 2D renderer: scales the arena to the canvas, then runs the
 * presenters back to front (guide 8.13, spec 20.1): arena (hazards,
 * telegraphs, radar), blasts (explosion art), entities (collectables, enemies), bosses, fire
 * (projectiles, player weapons), player, overlay (effects, cues, tints).
 * Rendering only reads the world; a presentation style changes the art a
 * presenter draws, never what the simulation does.
 *
 * A pixel-art style (Retro, Stage 9) is drawn into a small buffer, one
 * pixel per grid cell (`pixelGridOf`), and scaled up without smoothing, so
 * sprites and drawn effects share one grid. Its animation clock moves in
 * whole steps (`PIXEL_ANIMATION_FPS`); positions still follow the world.
 */
import { PIXEL_ANIMATION_FPS, pixelGridOf } from '../../../shared/visual-styles.ts';
import { lerp } from '../core/math.ts';
import type { Vec2 } from '../core/vec2.ts';
import { fliesSanta, type ShipLook } from '../accounts/ship-look.ts';
import type { Body, World } from '../world/types.ts';
import { ArenaPresenter, drawGrid } from './arena-presenter.ts';
import { BlastPresenter } from './blast-presenter.ts';
import { BossPresenter } from './boss-presenter.ts';
import type { Effects } from './effects.ts';
import { EntityPresenter } from './entity-presenter.ts';
import { FirePresenter } from './fire-presenter.ts';
import { ModernEffectsLayer } from './modern-effects-layer.ts';
import { OverlayPresenter } from './overlay-presenter.ts';
import { PlayerPresenter } from './player-presenter.ts';
import { RetroHudLayer } from './retro-hud-layer.ts';
import type { DrawFrame, Presenter } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';

export class Renderer {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #effects: Effects;
  readonly #sprites: SpriteCache;
  readonly #modernEffects: ModernEffectsLayer;
  readonly #retroHud: RetroHudLayer;
  readonly #presenters: readonly Presenter[];
  /** The pixel-grid buffer, made on first use by a pixel-art style. */
  #buffer: { readonly canvas: HTMLCanvasElement; readonly ctx: CanvasRenderingContext2D } | null = null;
  readonly #observer: ResizeObserver;
  #time = 0;
  #dirty = true;
  #disposed = false;

  /** Set from the Reduce motion setting. */
  reducedMotion = false;

  constructor(canvas: HTMLCanvasElement, sprites: SpriteCache, effects: Effects, look: () => ShipLook) {
    const ctx = canvas.getContext('2d');
    if (ctx === null) throw new Error('Canvas 2D is not available');
    this.#canvas = canvas;
    this.#ctx = ctx;
    this.#effects = effects;
    this.#sprites = sprites;
    const game = canvas.closest<HTMLElement>('.game');
    if (game === null) throw new Error('Renderer canvas must be inside the game root');
    const retroHud = new RetroHudLayer(game);
    this.#retroHud = retroHud;
    try {
      this.#modernEffects = new ModernEffectsLayer(canvas, sprites, look);
    } catch (error) {
      retroHud.dispose();
      throw error;
    }
    const renderLook = (): ShipLook => {
      const current = look();
      return sprites.style === 'futuristic' ? { ...current, hull: '#e8edf2', decal: null } : current;
    };
    this.#presenters = [
      new ArenaPresenter(sprites, () => fliesSanta(look(), sprites.style)),
      // Below everything that can hurt the player, so smoke never hides it.
      new BlastPresenter(sprites, effects),
      new EntityPresenter(sprites),
      new BossPresenter(sprites, effects),
      new FirePresenter(sprites, renderLook),
      new PlayerPresenter(sprites, renderLook),
      new OverlayPresenter(effects, () => sprites.style === 'modern'),
    ];
    this.#observer = new ResizeObserver((entries) => {
      const entry = entries.find((item) => item.target === canvas);
      if (entry !== undefined) this.#resize(entry.contentRect.width, entry.contentRect.height);
    });
    this.#observer.observe(canvas);
  }

  /** Resize from the observer's measured box; never force layout in startup or input handlers. */
  #resize(width: number, height: number): void {
    const dpr = globalThis.devicePixelRatio || 1;
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (this.#canvas.width !== pixelWidth) this.#canvas.width = pixelWidth;
    if (this.#canvas.height !== pixelHeight) this.#canvas.height = pixelHeight;
    this.#dirty = true;
  }

  /** True after a resize cleared the canvas, until the next render. */
  get dirty(): boolean {
    return this.#dirty;
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#observer.disconnect();
    this.#modernEffects.dispose();
    this.#retroHud.dispose();
  }

  render(world: World | null, alpha: number, frameDt: number): void {
    if (this.#disposed) return;
    this.#dirty = false;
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
    const grid = pixelGridOf(this.#sprites.style);
    const buffer = grid === null ? null : this.#bufferFor(Math.round(w / grid), Math.round(h / grid));
    const target = buffer?.ctx ?? ctx;
    if (buffer === null || grid === null) {
      ctx.setTransform(s, 0, 0, s, ox + sx * s, oy + sy * s);
    } else {
      target.setTransform(1, 0, 0, 1, 0, 0);
      target.clearRect(0, 0, buffer.canvas.width, buffer.canvas.height);
      // Rotated and scaled sprites keep hard pixels on the grid too.
      target.imageSmoothingEnabled = false;
      target.setTransform(1 / grid, 0, 0, 1 / grid, Math.round(sx / grid), Math.round(sy / grid));
    }
    const at = (b: Body): Vec2 => ({ x: lerp(b.prev.x, b.pos.x, alpha), y: lerp(b.prev.y, b.pos.y, alpha) });
    this.#scene(target, world, at, frameDt, w, h, grid);
    if (buffer !== null) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buffer.canvas, ox, oy, w * s, h * s);
    }
    this.#modernEffects.render(this.#sprites.style === 'modern' ? world : null, this.#effects, w, h, this.#time, this.reducedMotion, { at, shake: { x: sx, y: sy } });
    this.#retroHud.render(this.#sprites.style === 'retro' ? { time: this.#time, reducedMotion: this.reducedMotion } : null);
  }

  #scene(ctx: CanvasRenderingContext2D, world: World | null, at: DrawFrame['at'], dt: number, w: number, h: number, grid: number | null): void {
    drawGrid(ctx, w, h);
    if (world === null) {
      for (const presenter of this.#presenters) presenter.reset?.();
      return;
    }
    const common = { ctx, dt, reducedMotion: this.reducedMotion, at, width: w, height: h };
    const frame: DrawFrame =
      grid === null
        ? { ...common, time: this.#time }
        : { ...common, time: Math.floor(this.#time * PIXEL_ANIMATION_FPS) / PIXEL_ANIMATION_FPS, grid };
    for (const presenter of this.#presenters) presenter.draw(frame, world);
  }

  #bufferFor(width: number, height: number): { readonly canvas: HTMLCanvasElement; readonly ctx: CanvasRenderingContext2D } | null {
    if (this.#buffer === null) {
      const canvas = this.#canvas.ownerDocument.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (ctx === null) return null;
      this.#buffer = { canvas, ctx };
    }
    const { canvas } = this.#buffer;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    return this.#buffer;
  }
}
