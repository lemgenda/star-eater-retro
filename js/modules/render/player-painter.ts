/**
 * Draws the player ship and everything worn on it: the thruster flame,
 * the Star Power aura with afterimages, then the ship's layers back to
 * front (spec 20.6) through one ship transform: engine glow, engine, beam
 * weapon, hull, projectile weapon, decal and shield. Modern is
 * one SVG picture of all its parts in the account's hull and decal colours
 * (`shared/modern-ship-parts.ts`), Retro is the same ship in pixels, and
 * Futuristic draws the selected WebP sprite-sheet design. Flicker warnings
 * near expiry stay at 2 Hz, under the three-flashes limit.
 */
import { needsOutline } from '../../../shared/ship-colours.ts';
import { pixelGridOf } from '../../../shared/visual-styles.ts';
import { MODERN_SHIP_SPAN } from '../../../shared/modern-ship-span.ts';
import { isSantaShipAvailable } from '../../../shared/seasonal-ships.ts';
import type { FuturisticShipDesign } from '../../../shared/ship-designs.ts';
import { shipAppearanceConfig } from '../../../shared/ship-appearance.ts';
import { centeredShipModuleMount } from '../../../shared/ship-mount-geometry.ts';
import { FUTURISTIC_SHEET_LAYER_ORDER } from '../../../shared/ship-presentation.ts';
import { starPowerBurns, starPowerStats } from '../powerups/power-stats.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { World } from '../world/types.ts';
import { flameColor, type Exhaust } from './exhaust.ts';
import type { PaintFrame } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import { shipLayers, type ShipLayer, type ShipLayerId } from './ship-layers.ts';
import { drawFuturisticSheetLayer, FuturisticShipSheets } from './futuristic-ship-sheets.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { DrawnStyle, ModernShipPictures, ShipArt } from './modern-ship-pictures.ts';
import { MOUNT_TABLES, type MountTable } from './ship-mounts.ts';
import { beamWeapon, engine, engineGlow, ionCore, projectileWeapon, retroHull, shield, shieldIntegrity, warnOff } from './ship-module-painter.ts';

const STAR_BLUE = '#1e90ff';
const TRAIL_LENGTH = 6;
/** Flame pictures of the ship per second. */
const FLICKER_FPS = 12;

/** The pictures of a drawn ship, and its afterimages of Star Power in their blue. */
interface DrawnShip {
  readonly ship: ModernShipPictures;
  readonly ghost: ModernShipPictures;
}

/** What the ship's layers are drawn with this frame. */
interface LayerFrame {
  readonly ctx: CanvasRenderingContext2D;
  readonly mounts: MountTable;
  readonly size: number;
}

/** The outline colour of a dark custom hull, and where its silhouette is drawn (px). */
const OUTLINE = '#eaf8f8';
const OUTLINE_OFFSETS: readonly (readonly [number, number])[] = [
  [-2, 0],
  [2, 0],
  [0, -2],
  [0, 2],
];

/**
 * Draws a ship whose art points up, turned so its nose lies on +x of ship
 * space. A pixel of the Retro ship is one cell of the arena's pixel grid.
 */
function drawNoseUp(ctx: CanvasRenderingContext2D, image: ShipArt, shipSize: number): void {
  const grid = pixelGridOf('retro') ?? 1;
  const size = image instanceof HTMLCanvasElement ? image.width * grid : shipSize * MODERN_SHIP_SPAN;
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.restore();
}

export class PlayerPainter {
  readonly #sprites: SpriteCache;
  readonly #exhaust: Exhaust;
  readonly #trail: { pos: Vec2; facing: number }[] = [];
  readonly #look: () => ShipLook;
  readonly #futuristicSheets = new FuturisticShipSheets();
  #requestedSheet: FuturisticShipDesign | null = null;
  readonly #repaint: () => void;
  #drawnShips: Readonly<Record<DrawnStyle, DrawnShip>> | null = null;
  #askedDrawnShips = false;
  readonly #inPage: () => boolean;

  /**
   * `look` reads the ship colours each frame, so a profile change shows at
   * once; `repaint` asks for a frame when a ship picture has loaded;
   * `inPage` is true while the page shows the effects around the ship
   * (`modern-ship-effects.ts`), which are then not painted here.
   */
  constructor(sprites: SpriteCache, exhaust: Exhaust, look: () => ShipLook, repaint: () => void = () => undefined, inPage: () => boolean = () => false) {
    this.#sprites = sprites;
    this.#exhaust = exhaust;
    this.#look = look;
    this.#repaint = repaint;
    this.#inPage = inPage;
  }

  reset(): void {
    this.#trail.length = 0;
  }

  draw(f: PaintFrame, world: World, p: Vec2, blinking: boolean): void {
    const pl = world.player;
    const size = world.config.rules.player.size;
    const look = this.#look();
    const layers = shipLayers(world, look, this.#sprites.style);
    const inPage = this.#inPage();
    if (pl.starPower > 0) {
      this.#trail.unshift({ pos: { ...p }, facing: pl.facing });
      this.#trail.length = Math.min(this.#trail.length, TRAIL_LENGTH);
      this.#afterimages(f, pl.starPower, size, layers, look);
      if (!inPage) this.#starPower(f, p, pl.starPower, size);
      if (!inPage && starPowerBurns(world)) this.#aura(f, p, starPowerStats(world).auraRadius);
    } else {
      this.#trail.length = 0;
      if (!inPage && pl.glow > 0) this.#glow(f, p, size);
    }
    if (!inPage) this.#flame(f);
    const integrity = shieldIntegrity(pl);
    if (!blinking) {
      // The picture of a drawn ship has its own flames.
      if (this.#drawnShip() === null) this.#nozzle(f, p, pl.facing, pl.thrust, size);
      if (!inPage) this.#brakeNozzles(f, p, pl.facing, pl.braking, size);
      this.#layers(f, layers, p, pl.facing, size, look, integrity);
    }
    const shieldLayer = layers.find((l) => l.id === 'shield');
    if (shieldLayer?.visible === true && !inPage) {
      const power = world.powers.shield;
      const futuristicSpriteShield = this.#sprites.style === 'futuristic' && shipAppearanceConfig.futuristic.shields[look.futuristicDesign].source === 'sprite';
      if (!futuristicSpriteShield) {
        shield(f, shieldLayer, p, world.config.rules.powerups.shield.radius, power.status === 'active' ? power.remaining : Infinity, this.#sprites.style, integrity);
      }
    }
  }

  /** Every visible layer but the shield, back to front, in ship space. */
  #layers(f: PaintFrame, layers: readonly ShipLayer[], p: Vec2, facing: number, size: number, look: ShipLook, shieldIntegrity: number): void {
    const ctx = f.ctx;
    const frame: LayerFrame = { ctx, mounts: MOUNT_TABLES[this.#sprites.style], size };
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(facing);
    if (this.#sprites.style === 'futuristic') {
      const design = look.futuristicDesign === 'santa' && !isSantaShipAvailable() ? 'hunter' : look.futuristicDesign;
      this.#requestFuturisticSheets(design);
      const sheet = this.#futuristicSheets.get(design);
      if (sheet !== null) {
        this.#drawFuturisticLayers(ctx, sheet, layers, size, design, shieldIntegrity);
        ctx.restore();
        return;
      }
    }
    const shortFlame = !f.reducedMotion && layers.some((layer) => layer.id === 'engineGlow' && layer.visible) && Math.floor(f.time * FLICKER_FPS) % 2 === 1;
    const picture = this.#drawnShip()?.ship.get(layers, look, shortFlame) ?? null;
    if (picture !== null) drawNoseUp(ctx, picture, size);
    else for (const layer of layers) if (layer.visible) this.#layer(frame, layer, look);
    ctx.restore();
  }

  /** The pictures of the ship in Modern and Retro; the first call loads their module. Until then the parts are painted one by one. */
  #drawnShip(): DrawnShip | null {
    const { style } = this.#sprites;
    if (style === 'futuristic') return null;
    if (!this.#askedDrawnShips) {
      this.#askedDrawnShips = true;
      detach(this.#loadDrawnShips(), 'ship.picturesLoadRejected');
    }
    return this.#drawnShips?.[style] ?? null;
  }

  async #loadDrawnShips(): Promise<void> {
    const { ModernShipPictures: Pictures } = await import('./modern-ship-pictures.ts');
    const drawn = (style: DrawnStyle): DrawnShip => ({ ship: new Pictures(this.#repaint, style), ghost: new Pictures(this.#repaint, style) });
    this.#drawnShips = { modern: drawn('modern'), retro: drawn('retro') };
    this.#repaint();
  }

  #requestFuturisticSheets(design: FuturisticShipDesign): void {
    if (this.#requestedSheet === design) return;
    this.#requestedSheet = design;
    this.#futuristicSheets.load(design).catch((error: unknown) => {
      // Permit a later frame to retry after a transient decode/processing failure.
      // Do not clear a newer design request if the player changed presets meanwhile.
      if (this.#requestedSheet === design) this.#requestedSheet = null;
      if (!(error instanceof Error)) throw error;
      logger.warning('ship.futuristicSheetLoadFailed', { design, ...errorContext(error) });
    });
  }

  #drawFuturisticLayers(
    ctx: CanvasRenderingContext2D,
    sheet: NonNullable<ReturnType<FuturisticShipSheets['get']>>,
    layers: readonly ShipLayer[],
    size: number,
    design: FuturisticShipDesign,
    shieldIntegrity: number,
  ): void {
    const variation = (id: ShipLayerId): number => layers.find((layer) => layer.id === id)?.variation ?? 1;
    const visible = (id: ShipLayerId): boolean => layers.find((layer) => layer.id === id)?.visible === true;
    ctx.save();
    // The sandbox sheets face down-screen; rotate them so ship-space +x is the nose.
    ctx.rotate(-Math.PI / 2);
    const mounts = MOUNT_TABLES.futuristic;
    const sheetOffset = (point: { readonly x: number; readonly y: number }, legacyNoseOffset: number) => ({
      x: -point.y * size,
      y: (point.x + legacyNoseOffset) * size,
    });
    const center = (points: readonly { readonly x: number; readonly y: number }[]) => ({
      x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
      y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
    });
    const engineOffset = sheetOffset(mounts.engine, 0.08);
    const projectileLayer = layers.find((layer) => layer.id === 'projectileWeapon');
    const beamLayer = layers.find((layer) => layer.id === 'beamWeapon');
    const projectileMount = projectileLayer === undefined
      ? null
      : centeredShipModuleMount(projectileLayer, mounts);
    const beamMount = beamLayer === undefined
      ? null
      : centeredShipModuleMount(beamLayer, mounts);
    const projectileOffset = sheetOffset(projectileMount ?? center(mounts.modules.noseBlasters), -0.06);
    const beamOffset = sheetOffset(beamMount ?? mounts.modules.noseEmitter[0] ?? { x: 0.4, y: 0 }, -0.28);
    for (const { id, row } of FUTURISTIC_SHEET_LAYER_ORDER) {
      if (!visible(id)) continue;
      switch (id) {
        case 'engine':
          drawFuturisticSheetLayer(ctx, sheet, row, variation(id), size * 0.62, engineOffset.x, engineOffset.y);
          break;
        case 'beamWeapon':
          drawFuturisticSheetLayer(ctx, sheet, row, variation(id), size * 0.62, beamOffset.x, beamOffset.y);
          break;
        case 'hull':
          ctx.save();
          if (shipAppearanceConfig.futuristic.orientations[design] === 'up') ctx.rotate(Math.PI);
          drawFuturisticSheetLayer(ctx, sheet, row, variation(id), size);
          ctx.restore();
          break;
        case 'projectileWeapon':
          drawFuturisticSheetLayer(ctx, sheet, row, variation(id), size * 0.65, projectileOffset.x, projectileOffset.y);
          break;
        case 'ionCore':
          drawFuturisticSheetLayer(ctx, sheet, row, variation(id), size * 0.36);
          break;
        case 'shield': {
          if (shipAppearanceConfig.futuristic.shields[design].source !== 'sprite') break;
          const shieldSettings = shipAppearanceConfig.futuristic.shields[design];
          ctx.save();
          ctx.globalAlpha = Math.max(0, Math.min(1, shieldIntegrity));
          if (shieldSettings.orientation === 'up') ctx.rotate(Math.PI);
          drawFuturisticSheetLayer(ctx, sheet, row, variation(id), size * shieldSettings.scale, 0, shieldSettings.yOffset);
          ctx.restore();
          break;
        }
      }
    }
    ctx.restore();
  }

  #layer(f: LayerFrame, layer: ShipLayer, look: ShipLook): void {
    const draw: Record<ShipLayerId, () => void> = {
      engineGlow: () => {
        engineGlow(f.ctx, layer, f.mounts, f.size);
      },
      engine: () => {
        engine(f.ctx, layer, f.mounts, f.size);
      },
      beamWeapon: () => {
        beamWeapon(f.ctx, layer, f.mounts, f.size);
      },
      hull: () => {
        this.#hull(f.ctx, f.size, look.hull, layer.variation);
      },
      projectileWeapon: () => {
        projectileWeapon(f.ctx, layer, f.mounts, f.size);
      },
      ionCore: () => {
        ionCore(f.ctx, layer, f.size, this.#sprites.style);
      },
      decal: () => {
        if (this.#sprites.style === 'futuristic' && layer.tint !== null) this.#sprite(f.ctx, 'player-decal', layer.tint, f.size);
      },
      // The shield is drawn around the ship, after every layer, by `draw`.
      shield: () => undefined,
    };
    draw[layer.id]();
  }

  /** The hull sprite; a custom hull too dark for the arena gets a light outline, the silhouette drawn offset behind it. */
  #hull(ctx: CanvasRenderingContext2D, size: number, color: string, variation: number): void {
    if (this.#sprites.style === 'retro') {
      retroHull(ctx, size, color, variation);
      return;
    }
    const sprite = this.#sprites.get('player-avatar', color, size);
    if (sprite === null) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, size / 3, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const outline = needsOutline(color) ? this.#sprites.get('player-avatar', OUTLINE, size) : null;
    if (outline !== null) for (const [dx, dy] of OUTLINE_OFFSETS) ctx.drawImage(outline, dx - size / 2, dy - size / 2, size, size);
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
  }

  #sprite(ctx: CanvasRenderingContext2D, name: string, color: string, size: number): void {
    const sprite = this.#sprites.get(name, color, size);
    if (sprite !== null) ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
  }

  /** Afterimages of Star Power along the last places of the ship. */
  #afterimages(f: PaintFrame, left: number, size: number, layers: readonly ShipLayer[], look: ShipLook): void {
    const dim = warnOff(left, f.time) ? 0.45 : 1;
    const picture = this.#drawnShip()?.ghost.get(layers, { ...look, hull: STAR_BLUE, decal: null }, false) ?? null;
    f.ctx.save();
    f.ctx.globalCompositeOperation = 'lighter';
    this.#trail.slice(1).forEach((ghost, i) => {
      this.#ghost(f.ctx, ghost.pos, ghost.facing, size, 0.28 * (1 - i / TRAIL_LENGTH) * dim, picture);
    });
    f.ctx.restore();
  }

  /** One afterimage, translucent: the drawn ship, or the hull alone. */
  #ghost(ctx: CanvasRenderingContext2D, p: Vec2, facing: number, size: number, alpha: number, picture: ShipArt | null): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(facing);
    if (picture !== null) drawNoseUp(ctx, picture, size);
    else if (this.#sprites.style === 'retro') retroHull(ctx, size, STAR_BLUE, 1);
    else {
      const sprite = this.#sprites.get('player-avatar', STAR_BLUE, size);
      if (sprite !== null) ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    }
    ctx.restore();
  }

  #glow(f: PaintFrame, p: Vec2, size: number): void {
    const radius = size * 0.83;
    const g = f.ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, radius);
    g.addColorStop(0, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    f.ctx.fillStyle = g;
    f.ctx.beginPath();
    f.ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    f.ctx.fill();
  }

  /** Endless Star Power: a steady ring marking the reach of the burning aura. */
  #aura(f: PaintFrame, p: Vec2, radius: number): void {
    const ctx = f.ctx;
    ctx.save();
    ctx.strokeStyle = 'rgba(150, 215, 255, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  /** Star Power: pulsing aura, turning light rays, orbiting sparks. */
  #starPower(f: PaintFrame, p: Vec2, left: number, size: number): void {
    const ctx = f.ctx;
    const t = f.reducedMotion ? 0 : f.time;
    const dim = warnOff(left, f.time) ? 0.45 : 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const r = size * (1.08 + Math.sin(t * 7) * 0.12);
    const inner = size * 0.375;
    const tip = r + size * 0.46;
    const orbit = r - size * 0.17;
    const g = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, r);
    g.addColorStop(0, `rgba(190, 235, 255, ${0.9 * dim})`);
    g.addColorStop(0.45, `rgba(30, 144, 255, ${0.55 * dim})`);
    g.addColorStop(1, 'rgba(30, 144, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(150, 215, 255, ${0.35 * dim})`;
    for (let i = 0; i < 8; i++) {
      const a = t * 1.6 + (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(a - 0.08) * inner, p.y + Math.sin(a - 0.08) * inner);
      ctx.lineTo(p.x + Math.cos(a) * tip, p.y + Math.sin(a) * tip);
      ctx.lineTo(p.x + Math.cos(a + 0.08) * inner, p.y + Math.sin(a + 0.08) * inner);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(255, 255, 255, ${dim})`;
    for (let i = 0; i < 3; i++) {
      const a = -t * 4 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * orbit, p.y + Math.sin(a) * orbit, size / 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  #flame(f: PaintFrame): void {
    const ctx = f.ctx;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const pt of this.#exhaust.particles) {
      const heat = pt.life / pt.max;
      ctx.globalAlpha = Math.min(1, heat * 1.1);
      ctx.fillStyle = flameColor(heat);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.6 + (1 - heat) * 0.9), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Bright cone at the nozzle while burning; length follows thrust. */
  #nozzle(f: PaintFrame, p: Vec2, facing: number, thrust: number, size: number): void {
    if (thrust <= 0) return;
    const ctx = f.ctx;
    const flicker = f.reducedMotion ? 1 : 0.8 + Math.random() * 0.4;
    const len = size * (0.25 + 0.45 * thrust) * flicker;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(facing);
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createLinearGradient(-size * 0.4, 0, -size * 0.4 - len, 0);
    g.addColorStop(0, 'rgba(255, 250, 220, 0.95)');
    g.addColorStop(0.5, 'rgba(255, 190, 60, 0.7)');
    g.addColorStop(1, 'rgba(255, 90, 30, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-size * 0.38, -size * 0.12);
    ctx.lineTo(-size * 0.4 - len, 0);
    ctx.lineTo(-size * 0.38, size * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  /** Twin forward-facing jets while the ship applies reverse thrust. */
  #brakeNozzles(f: PaintFrame, p: Vec2, facing: number, braking: number, size: number): void {
    if (braking <= 0) return;
    const ctx = f.ctx;
    const strength = Math.min(1, braking / 0.8);
    const len = size * (0.12 + 0.2 * strength);
    const width = size * 0.035;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(facing);
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      const y = side * size * 0.11;
      const gradient = ctx.createLinearGradient(size * 0.28, y, size * 0.28 + len, y);
      gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
      gradient.addColorStop(0.55, 'rgba(190,235,255,0.72)');
      gradient.addColorStop(1, 'rgba(100,190,255,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.moveTo(size * 0.28, y - width);
      ctx.lineTo(size * 0.28 + len, y);
      ctx.lineTo(size * 0.28, y + width);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

}
