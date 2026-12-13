/**
 * Draws the player ship and everything worn on it: the modular layers
 * (spec 20.7) back to front in the account's palette colours, thruster
 * flame, Star Power aura with afterimages, and the retro glowing shield.
 * Flicker warnings near expiry stay at 2 Hz, under the three-flashes
 * limit.
 */
import { needsOutline } from '../../../shared/ship-colours.ts';
import { starPowerBurns, starPowerStats } from '../powerups/power-stats.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { World } from '../world/types.ts';
import { flameColor, type Exhaust } from './exhaust.ts';
import type { SpriteCache } from './sprite-cache.ts';
import type { ShipLook } from '../accounts/ship-look.ts';
import { DEFAULT_VISUAL_STYLE } from '../../../shared/visual-styles.ts';
import { paintBeamWeapon, paintEngine, paintProjectileWeapon, WEAPON_DEFAULT, type ShipSpace } from './layer-painter.ts';
import { shipLayers, type ShipLayer } from './ship-layers.ts';
import { MOUNT_TABLES } from './ship-mounts.ts';

const SHIELD = '#39ff14';
const STAR_BLUE = '#1e90ff';
const TRAIL_LENGTH = 6;
const WARN_LEFT = 2;
const WARN_HZ = 2;

export interface PaintFrame {
  readonly ctx: CanvasRenderingContext2D;
  readonly time: number;
  readonly reducedMotion: boolean;
}

/** True during the "off" half of a 2 Hz expiry warning. */
const warnOff = (left: number, time: number): boolean => left < WARN_LEFT && Math.floor(time * WARN_HZ * 2) % 2 === 1;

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
    if (blinking) return;
    const look = this.#look();
    const space: ShipSpace = { ctx: f.ctx, pos: p, facing: pl.facing, size, mounts: MOUNT_TABLES[this.#sprites.style ?? DEFAULT_VISUAL_STYLE] };
    for (const layer of shipLayers(world)) if (layer.visible) this.#layer(f, space, layer, look, pl.thrust);
  }

  /** One layer, in its colour: hull, shield and engine the hull colour, weapons the decal colour (spec 20.7). */
  #layer(f: PaintFrame, s: ShipSpace, layer: ShipLayer, look: ShipLook, thrust: number): void {
    const weapon = look.decal ?? WEAPON_DEFAULT;
    switch (layer.id) {
      case 'engineGlow':
        this.#nozzle(f, s.pos, s.facing, thrust, s.size);
        return;
      case 'engine':
        paintEngine(s, layer, look.hull);
        return;
      case 'beamWeapon':
        paintBeamWeapon(s, layer, weapon);
        return;
      case 'hull':
        this.#ship(f.ctx, s.pos, s.facing, s.size, 1, look.hull);
        return;
      case 'projectileWeapon':
        paintProjectileWeapon(s, layer, weapon);
        return;
      case 'decal':
        this.#decal(f.ctx, s, look.decal);
        return;
      case 'shield':
        // The shield bubble needs the power-up's timer: ShipPresenter draws it last, through `shield`.
        return;
    }
  }

  #decal(ctx: CanvasRenderingContext2D, s: ShipSpace, decal: string | null): void {
    const sprite = decal === null ? null : this.#sprites.get('player-decal', decal, s.size);
    if (sprite === null) return;
    ctx.save();
    ctx.translate(s.pos.x, s.pos.y);
    ctx.rotate(s.facing);
    ctx.drawImage(sprite, -s.size / 2, -s.size / 2, s.size, s.size);
    ctx.restore();
  }

  #ship(ctx: CanvasRenderingContext2D, p: Vec2, facing: number, size: number, alpha: number, color: string): void {
    const sprite = this.#sprites.get('player-avatar', color, size);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(facing);
    if (sprite !== null) {
      // A custom hull too dark for the arena gets a light outline: the silhouette drawn offset behind it.
      const outline = needsOutline(color) ? this.#sprites.get('player-avatar', OUTLINE, size) : null;
      if (outline !== null) for (const [dx, dy] of OUTLINE_OFFSETS) ctx.drawImage(outline, dx - size / 2, dy - size / 2, size, size);
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, size / 3, 0, Math.PI * 2);
      ctx.fill();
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
      this.#ship(ctx, ghost.pos, ghost.facing, size, 0.28 * (1 - i / TRAIL_LENGTH) * dim, STAR_BLUE);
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

  /**
   * Retro shield: neon glow, two counter-rotating dashed rings and a sweep;
   * the outer ring thickens with the Capacitor's variation (spec 20.7).
   */
  shield(f: PaintFrame, p: Vec2, radius: number, left: number, variation = 0): void {
    const ctx = f.ctx;
    const t = f.reducedMotion ? 0 : f.time;
    const dim = warnOff(left, f.time) ? 0.4 : 1;
    const r = radius + Math.sin(t * 5) * 1.5;
    ctx.save();
    const fill = ctx.createRadialGradient(p.x, p.y, r * 0.35, p.x, p.y, r);
    fill.addColorStop(0, 'rgba(57, 255, 20, 0)');
    fill.addColorStop(0.85, `rgba(57, 255, 20, ${0.14 * dim})`);
    fill.addColorStop(1, `rgba(57, 255, 20, ${0.32 * dim})`);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = SHIELD;
    ctx.shadowBlur = 16 + Math.sin(t * 3) * 6;
    ctx.globalAlpha = dim;
    ctx.strokeStyle = SHIELD;
    ctx.lineWidth = 3 + variation * 0.3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(180, 255, 160, 0.8)';
    for (const [inset, dir, dash] of [
      [5, 1, [10, 7]],
      [10, -1, [4, 9]],
    ] as const) {
      ctx.setLineDash(dash);
      ctx.lineDashOffset = dir * t * 40;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r - inset, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(230, 255, 220, 0.9)';
    ctx.lineWidth = 4;
    const sweep = t * 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, sweep, sweep + 0.6);
    ctx.stroke();
    ctx.restore();
  }
}
