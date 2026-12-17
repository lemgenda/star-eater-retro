/**
 * Draws the player ship and everything worn on it: the thruster flame,
 * the Star Power aura with afterimages, then the ship's layers back to
 * front (spec 20.6) through one ship transform: engine glow, engine, beam
 * weapon, hull, projectile weapon, decal and shield. Retro uses one tint
 * for all ship layers, Modern uses the account's hull and decal colours,
 * and Futuristic draws the selected WebP sprite-sheet design. Flicker warnings
 * near expiry stay at 2 Hz, under the three-flashes limit.
 */
import { needsOutline } from '../../../shared/ship-colours.ts';
import { buildModernShipSvg } from '../../../shared/modern-ship-svg.ts';
import santaAvatarUrl from '../../../sandbox/assets/xmas/santa..svg?url';
import { isSantaShipAvailable } from '../../../shared/seasonal-ships.ts';
import type { FuturisticShipDesign } from '../../../shared/ship-designs.ts';
import { shipAppearanceConfig } from '../../../shared/ship-appearance.ts';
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
import { errorContext, logger } from '../core/logger.ts';
import { MOUNT_TABLES, type MountTable } from './ship-mounts.ts';
import { beamWeapon, engine, engineGlow, ionCore, projectileWeapon, shield, warnOff } from './ship-module-painter.ts';

const STAR_BLUE = '#1e90ff';
const TRAIL_LENGTH = 6;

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

export class PlayerPainter {
  readonly #sprites: SpriteCache;
  readonly #exhaust: Exhaust;
  readonly #trail: { pos: Vec2; facing: number }[] = [];
  readonly #look: () => ShipLook;
  readonly #futuristicSheets = new FuturisticShipSheets();
  #requestedSheet: FuturisticShipDesign | null = null;
  readonly #modernHullImages = new Map<string, HTMLImageElement>();
   #santaHullImage: HTMLImageElement | null = null;

  /** `look` reads the ship colours each frame, so a profile change shows at once. */
  constructor(sprites: SpriteCache, exhaust: Exhaust, look: () => ShipLook) {
    this.#sprites = sprites;
    this.#exhaust = exhaust;
    this.#look = look;
  }

  reset(): void {
    this.#trail.length = 0;
  }

  draw(f: PaintFrame, world: World, p: Vec2, blinking: boolean): void {
    const pl = world.player;
    const size = world.config.rules.player.size;
    if (pl.starPower > 0) {
      this.#trail.unshift({ pos: { ...p }, facing: pl.facing });
      this.#trail.length = Math.min(this.#trail.length, TRAIL_LENGTH);
      this.#starPower(f, p, pl.starPower, size);
      if (starPowerBurns(world)) this.#aura(f, p, starPowerStats(world).auraRadius);
    } else {
      this.#trail.length = 0;
      if (pl.glow > 0) this.#glow(f, p);
    }
    this.#flame(f);
    const look = this.#look();
    const layers = shipLayers(world, look, this.#sprites.style);
    if (!blinking) {
      this.#nozzle(f, p, pl.facing, pl.thrust, size);
      this.#brakeNozzles(f, p, pl.facing, pl.braking, size);
      this.#layers(f.ctx, layers, p, pl.facing, size, look, pl.health === null || pl.health.shieldMax <= 0 ? 1 : pl.health.shield / pl.health.shieldMax);
    }
    const shieldLayer = layers.find((l) => l.id === 'shield');
    if (shieldLayer?.visible === true) {
      const power = world.powers.shield;
      const integrity = pl.health === null || pl.health.shieldMax <= 0 ? 1 : pl.health.shield / pl.health.shieldMax;
      const futuristicSpriteShield = this.#sprites.style === 'futuristic' && shipAppearanceConfig.futuristic.shields[look.futuristicDesign].source === 'sprite';
      if (!futuristicSpriteShield) {
        shield(f, shieldLayer, p, world.config.rules.powerups.shield.radius, power.status === 'active' ? power.remaining : Infinity, this.#sprites.style, integrity);
      }
    }
  }

  /** Every visible layer but the shield, back to front, in ship space. */
  #layers(ctx: CanvasRenderingContext2D, layers: readonly ShipLayer[], p: Vec2, facing: number, size: number, look: ShipLook, shieldIntegrity: number): void {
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
    for (const layer of layers) if (layer.visible) this.#layer(frame, layer, look);
    ctx.restore();
  }

  #requestFuturisticSheets(design: FuturisticShipDesign): void {
    if (this.#requestedSheet === design) return;
    this.#requestedSheet = design;
    this.#futuristicSheets.load(design).catch((error: unknown) => {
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
    const projectileOffset = sheetOffset(center(mounts.modules.noseBlasters), -0.06);
    const beamOffset = sheetOffset(mounts.modules.noseEmitter[0] ?? { x: 0.4, y: 0 }, -0.28);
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
        this.#hull(f.ctx, f.size, look.hull, layer.variation, look.decal);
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
  #hull(ctx: CanvasRenderingContext2D, size: number, color: string, variation: number, decal: string | null): void {
    if (this.#sprites.style === 'retro') {
      this.#retroHull(ctx, size, color, variation);
      return;
    }
    if (this.#sprites.style === 'modern') {
      if (this.#look().futuristicDesign === 'santa' && isSantaShipAvailable()) {
        this.#santaHullImage ??= new Image();
        this.#santaHullImage.decoding = 'async';
        if (this.#santaHullImage.src === '') this.#santaHullImage.src = santaAvatarUrl;
        if (this.#santaHullImage.complete && this.#santaHullImage.naturalWidth > 0) {
          ctx.drawImage(this.#santaHullImage, -size / 2, -size / 2, size, size);
          return;
        }
      }
      const key = `${color}|${decal ?? 'none'}|${variation}`;
      let image = this.#modernHullImages.get(key);
      if (image === undefined) {
        image = new Image();
        image.decoding = 'async';
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildModernShipSvg(color, decal, variation))}`;
        this.#modernHullImages.set(key, image);
      }
      if (image.complete && image.naturalWidth > 0) {
        ctx.drawImage(image, -size / 2, -size / 2, size, size);
        return;
      }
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

  /** Sprite-free, colourable pixel hull. Coordinates are ship-space (+x is the nose). */
  #retroHull(ctx: CanvasRenderingContext2D, size: number, color: string, variation: number): void {
    const unit = Math.max(2, Math.round(size / 18));
    const block = (x: number, y: number, w: number, h: number): void => {
      const left = Math.round(x * size / unit) * unit;
      const top = Math.round(y * size / unit) * unit;
      const width = Math.max(unit, Math.round(w * size / unit) * unit);
      const height = Math.max(unit, Math.round(h * size / unit) * unit);
      ctx.fillRect(left, top, width, height);
    };
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.lineWidth = unit;
    // Central fuselage and stepped nose.
    block(-0.25, -0.105, 0.57, 0.21);
    block(0.18, -0.07, 0.20, 0.14);
    block(0.34, -0.035, 0.11, 0.07);
    // Broad wing roots and stepped outer tips.
    block(-0.18, -0.27, 0.30, 0.16);
    block(-0.18, 0.11, 0.30, 0.16);
    block(-0.31, -0.22, 0.17, 0.12);
    block(-0.31, 0.10, 0.17, 0.12);
    // Rear stabiliser grows with Structural Integrity progression.
    block(-0.39, -0.055, 0.15, 0.11);
    if (variation >= 4) {
      block(-0.24, -0.34, 0.13, 0.08);
      block(-0.24, 0.26, 0.13, 0.08);
    }
    if (variation >= 7) {
      block(-0.04, -0.32, 0.12, 0.07);
      block(-0.04, 0.25, 0.12, 0.07);
    }
    if (variation >= 10) block(0.05, -0.045, 0.20, 0.09);
    ctx.restore();
  }

  #sprite(ctx: CanvasRenderingContext2D, name: string, color: string, size: number): void {
    const sprite = this.#sprites.get(name, color, size);
    if (sprite !== null) ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
  }

  /** A Star Power afterimage: the hull alone, translucent. */
  #ghost(ctx: CanvasRenderingContext2D, p: Vec2, facing: number, size: number, alpha: number): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(facing);
    if (this.#sprites.style === 'retro') this.#retroHull(ctx, size, STAR_BLUE, 1);
    else {
      const sprite = this.#sprites.get('player-avatar', STAR_BLUE, size);
      if (sprite !== null) ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    }
    ctx.restore();
  }

  #glow(f: PaintFrame, p: Vec2): void {
    const g = f.ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, 40);
    g.addColorStop(0, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    f.ctx.fillStyle = g;
    f.ctx.beginPath();
    f.ctx.arc(p.x, p.y, 40, 0, Math.PI * 2);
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

  /** Star Power: pulsing aura, turning light rays, orbiting sparks, afterimages. */
  #starPower(f: PaintFrame, p: Vec2, left: number, size: number): void {
    const ctx = f.ctx;
    const t = f.reducedMotion ? 0 : f.time;
    const dim = warnOff(left, f.time) ? 0.45 : 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    this.#trail.slice(1).forEach((ghost, i) => {
      this.#ghost(ctx, ghost.pos, ghost.facing, size, 0.28 * (1 - i / TRAIL_LENGTH) * dim);
    });
    const r = 52 + Math.sin(t * 7) * 6;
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
      ctx.moveTo(p.x + Math.cos(a - 0.08) * 18, p.y + Math.sin(a - 0.08) * 18);
      ctx.lineTo(p.x + Math.cos(a) * (r + 22), p.y + Math.sin(a) * (r + 22));
      ctx.lineTo(p.x + Math.cos(a + 0.08) * 18, p.y + Math.sin(a + 0.08) * 18);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(255, 255, 255, ${dim})`;
    for (let i = 0; i < 3; i++) {
      const a = -t * 4 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * (r - 8), p.y + Math.sin(a) * (r - 8), 3, 0, Math.PI * 2);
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
