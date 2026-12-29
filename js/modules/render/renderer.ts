/**
 * Canvas 2D renderer: scales the arena to the canvas, then runs the
 * presenters back to front (guide 8.13, spec 20.1): arena (hazards,
 * telegraphs, radar), blasts (explosion art), entities (collectables, enemies), bosses, fire
 * (projectiles, player weapons), wingmen, player, overlay (effects, cues, tints).
 * In Modern the collectables, enemies, bosses, wrecks, fire, explosions and
 * the lights of the ship are page elements around the upper of two canvases (`modern-object-layer.ts`).
 * Rendering only reads the world; a presentation style changes the art a
 * presenter draws, never what the simulation does.
 *
 * A pixel-art style (Retro, Stage 9) is drawn into a small buffer, one
 * pixel per grid cell (`pixelGridOf`), and scaled up without smoothing, so
 * sprites and drawn effects share one grid. Its animation clock moves in
 * whole steps (`PIXEL_ANIMATION_FPS`); positions still follow the world.
 */
import { PIXEL_ANIMATION_FPS, pixelGridOf, type VisualStyleId } from '../../../shared/visual-styles.ts';
import { detach } from '../core/detach.ts';
import { lerp } from '../core/math.ts';
import type { Vec2 } from '../core/vec2.ts';
import { drawnWeapons, fliesSanta, type ShipLook } from '../accounts/ship-look.ts';
import type { Body, World } from '../world/types.ts';
import { ArenaPresenter, drawGrid } from './arena-presenter.ts';
import { BlastPresenter } from './blast-presenter.ts';
import { BossPresenter, EyePresenter } from './boss-presenter.ts';
import type { Effects } from './effects.ts';
import { EntityPresenter } from './entity-presenter.ts';
import type { Exhaust } from './exhaust.ts';
import { FirePresenter } from './fire-presenter.ts';
import { ModernEffectsLayer } from './modern-effects-layer.ts';
import type { ModernObjectLayer } from './modern-object-layer.ts';
import { OverlayPresenter } from './overlay-presenter.ts';
import { requestPlayerFire } from './player-fire-art.ts';
import { PlayerPresenter } from './player-presenter.ts';
import { RetroHudLayer } from './retro-hud-layer.ts';
import type { DrawFrame, Presenter } from './presenter.ts';
import { PREPARED_SHIP_HULL } from './ship-parts-painter.ts';
import type { SpriteCache } from './sprite-cache.ts';
import { WingmanPresenter } from './wingman-presenter.ts';

/** A second canvas right behind `canvas`, of the same size and place. */
function underCanvas(canvas: HTMLCanvasElement): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const under = canvas.ownerDocument.createElement('canvas');
  under.className = 'modern-under-canvas';
  under.hidden = true;
  under.setAttribute('aria-hidden', 'true');
  const ctx = under.getContext('2d');
  if (ctx === null) throw new Error('Canvas 2D is not available');
  canvas.before(under);
  return { canvas: under, ctx };
}

export class Renderer {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #effects: Effects;
  readonly #sprites: SpriteCache;
  readonly #player: PlayerPresenter;
  readonly #modernEffects: ModernEffectsLayer;
  readonly #retroHud: RetroHudLayer;
  /** What lies under the objects, and what lies over them. */
  readonly #back: readonly Presenter[];
  readonly #front: readonly Presenter[];
  /** Modern's objects in the page; null until they are loaded, and the canvas draws them so long. */
  #objects: ModernObjectLayer | null = null;
  readonly #exhaust: Exhaust;
  #askedObjects = false;
  readonly #look: () => ShipLook;
  /** Modern's canvas under the object layer. */
  readonly #under: { readonly canvas: HTMLCanvasElement; readonly ctx: CanvasRenderingContext2D };
  /** The pixel-grid buffer, made on first use by a pixel-art style. */
  #buffer: { readonly canvas: HTMLCanvasElement; readonly ctx: CanvasRenderingContext2D } | null = null;
  readonly #observer: ResizeObserver;
  #time = 0;
  #dirty = true;
  /** CSS pixels per canvas pixel. */
  #cssScale = 1;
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
      this.#modernEffects = new ModernEffectsLayer(canvas, look);
    } catch (error) {
      retroHud.dispose();
      throw error;
    }
    const renderLook = (): ShipLook => {
      const current = look();
      return sprites.style === 'futuristic' ? { ...current, hull: PREPARED_SHIP_HULL, decal: null } : current;
    };
    this.#look = look;
    this.#under = underCanvas(canvas);
    const inPage = (): boolean => sprites.style === 'modern' && this.#objects !== null;
    const player = new PlayerPresenter(sprites, renderLook, () => { this.#dirty = true; }, inPage);
    this.#player = player;
    this.#exhaust = player.exhaust;
    this.#back = [
      new ArenaPresenter(sprites, () => fliesSanta(look(), sprites.style), inPage),
      // Below everything that can hurt the player, so smoke never hides it.
      new BlastPresenter(sprites, effects),
      new EntityPresenter(sprites, inPage),
      new BossPresenter(sprites, effects, inPage),
    ];
    this.#front = [
      new EyePresenter(sprites, inPage),
      new FirePresenter(sprites, renderLook, inPage),
      new WingmanPresenter(sprites, () => { this.#dirty = true; }),
      player,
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
    this.#under.canvas.width = this.#canvas.width;
    this.#under.canvas.height = this.#canvas.height;
    this.#cssScale = width / pixelWidth;
    this.#dirty = true;
  }

  /** Loads what the ship of this player needs in `style`, before that style is shown. */
  prepare(style: VisualStyleId): Promise<void> {
    return this.#player.prepare(style);
  }

  /** Starts loading the weapon effects of this player for the style on show, so the first shot has them. */
  requestWeapons(): void {
    if (this.#sprites.style === 'futuristic') requestPlayerFire(this.#sprites, drawnWeapons(this.#look(), 'futuristic'));
  }

  /** True after a resize cleared the canvas or a ship picture loaded, until the next render. */
  get dirty(): boolean {
    return this.#dirty;
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    this.#observer.disconnect();
    this.#modernEffects.dispose();
    this.#objects?.dispose();
    this.#under.canvas.remove();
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
    const objects = world !== null && this.#sprites.style === 'modern' ? this.#modernObjects() : null;
    const layered = world !== null && objects !== null;
    this.#under.canvas.hidden = !layered;
    if (layered) {
      const under = this.#under.ctx;
      under.setTransform(1, 0, 0, 1, 0, 0);
      under.clearRect(0, 0, this.#canvas.width, this.#canvas.height);
      under.setTransform(s, 0, 0, s, ox + sx * s, oy + sy * s);
      const frame = this.#scene(under, target, world, at, frameDt, w, h, grid);
      const css = this.#cssScale;
      if (frame !== null) objects.render(frame, world, this.#effects, { scale: s * css, x: (ox + sx * s) * css, y: (oy + sy * s) * css });
    } else {
      this.#scene(target, target, world, at, frameDt, w, h, grid);
      this.#objects?.clear();
    }
    if (buffer !== null) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(buffer.canvas, ox, oy, w * s, h * s);
    }
    this.#modernEffects.render(this.#sprites.style === 'modern' ? world : null, this.#effects, w, h, this.#time, this.reducedMotion, { at, shake: { x: sx, y: sy } });
    this.#retroHud.render(this.#sprites.style === 'retro' ? { time: this.#time, reducedMotion: this.reducedMotion } : null);
  }

  /** The layer of page elements; the first call loads it. */
  #modernObjects(): ModernObjectLayer | null {
    if (!this.#askedObjects) {
      this.#askedObjects = true;
      detach(this.#loadObjects(), 'modernObjects.loadRejected');
    }
    return this.#objects;
  }

  async #loadObjects(): Promise<void> {
    const { ModernObjectLayer: Layer } = await import('./modern-object-layer.ts');
    if (!this.#disposed) this.#objects = new Layer(this.#canvas, this.#look, this.#exhaust);
  }

  /** Draws the world, its lower half into `under`; the two are the same canvas unless page elements lie between them. */
  #scene(under: CanvasRenderingContext2D, ctx: CanvasRenderingContext2D, world: World | null, at: DrawFrame['at'], dt: number, w: number, h: number, grid: number | null): DrawFrame | null {
    drawGrid(under, w, h);
    if (world === null) {
      for (const presenter of [...this.#back, ...this.#front]) presenter.reset?.();
      return null;
    }
    const common = { ctx, dt, reducedMotion: this.reducedMotion, at, width: w, height: h };
    const frame: DrawFrame =
      grid === null
        ? { ...common, time: this.#time }
        : { ...common, time: Math.floor(this.#time * PIXEL_ANIMATION_FPS) / PIXEL_ANIMATION_FPS, grid };
    for (const presenter of this.#back) presenter.draw({ ...frame, ctx: under }, world);
    for (const presenter of this.#front) presenter.draw(frame, world);
    return frame;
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
