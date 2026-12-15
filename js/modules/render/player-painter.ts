/**
 * Draws the player ship and everything worn on it: the thruster flame,
 * the Star Power aura with afterimages, then the ship's layers back to
 * front (spec 20.6) through one ship transform: engine glow, engine, beam
 * weapon, hull, projectile weapon, decal and shield. The hull and decal
 * are today's sprites in the account's palette colours; the other layers
 * are placeholder modules (`ship-module-painter.ts`). Flicker warnings
 * near expiry stay at 2 Hz, under the three-flashes limit.
 */
import { needsOutline } from '../../../shared/ship-colours.ts';
import { starPowerBurns, starPowerStats } from '../powerups/power-stats.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { World } from '../world/types.ts';
import { flameColor, type Exhaust } from './exhaust.ts';
import type { PaintFrame } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import { shipLayers, type ShipLayer, type ShipLayerId } from './ship-layers.ts';
import { MOUNT_TABLES, type MountTable } from './ship-mounts.ts';
import { beamWeapon, engine, engineGlow, projectileWeapon, shield, warnOff } from './ship-module-painter.ts';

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
      this.#layers(f.ctx, layers, p, pl.facing, size, look);
    }
    const shieldLayer = layers.find((l) => l.id === 'shield');
    if (shieldLayer?.visible === true) {
      const power = world.powers.shield;
      shield(f, shieldLayer, p, world.config.rules.powerups.shield.radius, power.status === 'active' ? power.remaining : Infinity);
    }
  }

  /** Every visible layer but the shield, back to front, in ship space. */
  #layers(ctx: CanvasRenderingContext2D, layers: readonly ShipLayer[], p: Vec2, facing: number, size: number, look: ShipLook): void {
    const frame: LayerFrame = { ctx, mounts: MOUNT_TABLES[this.#sprites.style], size };
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(facing);
    for (const layer of layers) if (layer.visible) this.#layer(frame, layer, look);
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
        this.#hull(f.ctx, f.size, look.hull);
      },
      projectileWeapon: () => {
        projectileWeapon(f.ctx, layer, f.mounts, f.size);
      },
      decal: () => {
        if (look.decal !== null) this.#sprite(f.ctx, 'player-decal', look.decal, f.size);
      },
      // The shield is drawn around the ship, after every layer, by `draw`.
      shield: () => undefined,
    };
    draw[layer.id]();
  }

  /** The hull sprite; a custom hull too dark for the arena gets a light outline, the silhouette drawn offset behind it. */
  #hull(ctx: CanvasRenderingContext2D, size: number, color: string): void {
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

  /** A Star Power afterimage: the hull alone, translucent. */
  #ghost(ctx: CanvasRenderingContext2D, p: Vec2, facing: number, size: number, alpha: number): void {
    const sprite = this.#sprites.get('player-avatar', STAR_BLUE, size);
    if (sprite === null) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(facing);
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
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
}
