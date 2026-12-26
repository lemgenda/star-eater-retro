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
import { pixelGridOf, type VisualStyleId } from '../../../shared/visual-styles.ts';
import { MODERN_SHIP_SPAN } from '../../../shared/modern-ship-span.ts';
import { isSantaShipAvailable } from '../../../shared/seasonal-ships.ts';
import type { FuturisticShipDesign } from '../../../shared/ship-designs.ts';
import { partLayoutOf, shipAppearanceConfig } from '../../../shared/ship-appearance.ts';
import { centeredShipModuleMount } from '../../../shared/ship-mount-geometry.ts';
import { arrangedSheetRows, partOffset } from '../../../shared/ship-part-layout.ts';
import { starPowerBurns, starPowerStats } from '../powerups/power-stats.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { World } from '../world/types.ts';
import type { Exhaust } from './exhaust.ts';
import type { PaintFrame } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import { shipLayers, type ShipLayer, type ShipLayerId } from './ship-layers.ts';
import { drawFuturisticSheetLayer, FuturisticShipSheets } from './futuristic-ship-sheets.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { RetryWait } from '../core/retry-wait.ts';
import type { DrawnStyle, ModernShipPictures, ShipArt } from './modern-ship-pictures.ts';
import { drawAura, drawBrakeJets, drawFlame, drawNozzle, drawPickupGlow, drawStarPower } from './ship-light-painter.ts';
import { retroHull, shield, shieldIntegrity, warnOff } from './ship-module-painter.ts';
import { MOUNT_TABLES } from './ship-mounts.ts';
import { drawShipParts } from './ship-parts-painter.ts';

const STAR_BLUE = '#1e90ff';
const TRAIL_LENGTH = 6;
/** Flame pictures of the ship per second. */
const FLICKER_FPS = 12;

/** The pictures of a drawn ship, and its afterimages of Star Power in their blue. */
interface DrawnShip {
  readonly ship: ModernShipPictures;
  readonly ghost: ModernShipPictures;
}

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

/** The Futuristic ship on show: Santa's flies in its season only. */
const flownDesign = (look: ShipLook): FuturisticShipDesign =>
  look.futuristicDesign === 'santa' && !isSantaShipAvailable() ? 'hunter' : look.futuristicDesign;

export class PlayerPainter {
  readonly #sprites: SpriteCache;
  readonly #exhaust: Exhaust;
  readonly #trail: { pos: Vec2; facing: number }[] = [];
  readonly #look: () => ShipLook;
  readonly #futuristicSheets: FuturisticShipSheets;
  readonly #repaint: () => void;
  #drawnShips: Readonly<Record<DrawnStyle, DrawnShip>> | null = null;
  #askedDrawnShips = false;
  readonly #retry = new RetryWait();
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
    this.#futuristicSheets = new FuturisticShipSheets(repaint);
    this.#inPage = inPage;
  }

  reset(): void {
    this.#trail.length = 0;
  }

  /** Loads the pictures of the ship in `style` before it is drawn; a failure is logged and drawing asks for them again. */
  async prepare(style: VisualStyleId): Promise<void> {
    if (style === 'futuristic') await this.#futuristicSheets.prepare(flownDesign(this.#look()));
    else if (!this.#askedDrawnShips) {
      this.#askedDrawnShips = true;
      await this.#loadDrawnShips();
    }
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
      if (!inPage) drawStarPower(f, p, pl.starPower, size);
      if (!inPage && starPowerBurns(world)) drawAura(f, p, starPowerStats(world).auraRadius);
    } else {
      this.#trail.length = 0;
      if (!inPage && pl.glow > 0) drawPickupGlow(f, p, size);
    }
    if (!inPage) drawFlame(f, this.#exhaust);
    const integrity = shieldIntegrity(pl);
    if (!blinking) {
      // The picture of a drawn ship has its own flames.
      if (this.#drawnShip() === null) drawNozzle(f, p, pl.facing, pl.thrust, size);
      if (!inPage) drawBrakeJets(f, p, pl.facing, pl.braking, size);
      this.#layers(f, layers, p, pl.facing, size, look, integrity);
    }
    const shieldLayer = layers.find((l) => l.id === 'shield');
    if (shieldLayer?.visible === true && !inPage) {
      const power = world.powers.shield;
      // Until the sheet is there, its shield is not either.
      const design = flownDesign(look);
      const sheetHasShield = this.#sprites.style === 'futuristic' && shipAppearanceConfig.futuristic.shields[design].source === 'sprite' && this.#futuristicSheets.get(design) !== null;
      if (!sheetHasShield) {
        shield(f, shieldLayer, p, world.config.rules.powerups.shield.radius, power.status === 'active' ? power.remaining : Infinity, this.#sprites.style, integrity);
      }
    }
  }

  /** Every visible layer but the shield, back to front, in ship space. */
  #layers(f: PaintFrame, layers: readonly ShipLayer[], p: Vec2, facing: number, size: number, look: ShipLook, shieldIntegrity: number): void {
    const ctx = f.ctx;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(facing);
    if (this.#sprites.style === 'futuristic') {
      const design = flownDesign(look);
      this.#futuristicSheets.request(design);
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
    else drawShipParts(ctx, this.#sprites, layers, look.hull, MOUNT_TABLES[this.#sprites.style], size, partLayoutOf(this.#sprites.style === 'futuristic' ? flownDesign(look) : this.#sprites.style));
    ctx.restore();
  }

  /** The pictures of the ship in Modern and Retro; the first call loads their module. Until then the parts are painted one by one. */
  #drawnShip(): DrawnShip | null {
    const { style } = this.#sprites;
    if (style === 'futuristic') return null;
    if (!this.#askedDrawnShips && this.#retry.ready('pictures')) {
      this.#askedDrawnShips = true;
      detach(this.#loadDrawnShips(), 'ship.picturesLoadRejected');
    }
    return this.#drawnShips?.[style] ?? null;
  }

  async #loadDrawnShips(): Promise<void> {
    try {
      const { ModernShipPictures: Pictures } = await import('./modern-ship-pictures.ts');
      const drawn = (style: DrawnStyle): DrawnShip => ({ ship: new Pictures(this.#repaint, style), ghost: new Pictures(this.#repaint, style) });
      this.#drawnShips = { modern: drawn('modern'), retro: drawn('retro') };
      this.#repaint();
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      this.#retry.failed('pictures');
      this.#askedDrawnShips = false;
      logger.warning('ship.picturesLoadFailed', errorContext(error));
    }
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
    const layout = partLayoutOf(design);
    for (const { id, row } of arrangedSheetRows(layout)) {
      if (!visible(id)) continue;
      const moved = sheetOffset(partOffset(layout, id), 0);
      switch (id) {
        case 'engine':
          drawFuturisticSheetLayer(ctx, sheet, row, variation(id), size * 0.62, engineOffset.x + moved.x, engineOffset.y + moved.y);
          break;
        case 'beamWeapon':
          drawFuturisticSheetLayer(ctx, sheet, row, variation(id), size * 0.62, beamOffset.x + moved.x, beamOffset.y + moved.y);
          break;
        case 'hull':
          ctx.save();
          if (shipAppearanceConfig.futuristic.orientations[design] === 'up') ctx.rotate(Math.PI);
          drawFuturisticSheetLayer(ctx, sheet, row, variation(id), size);
          ctx.restore();
          break;
        case 'projectileWeapon':
          drawFuturisticSheetLayer(ctx, sheet, row, variation(id), size * 0.65, projectileOffset.x + moved.x, projectileOffset.y + moved.y);
          break;
        case 'ionCore':
          drawFuturisticSheetLayer(ctx, sheet, row, variation(id), size * 0.36, moved.x, moved.y);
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
}
