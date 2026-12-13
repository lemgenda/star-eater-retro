/**
 * Light idle animation for pickups: a springy pop when one appears, a soft
 * glow that breathes in its colour, and a gentle float. Stars sway and
 * now and then catch a twinkle; the Red Rocket rocks; Azure Bombs stay put
 * (they are boss targets) and send out a slow target ring instead. Motion
 * runs on the item's own age, so it freezes with the game; the Reduce
 * motion setting keeps only the glow, without the breathing.
 */
import type { CollectableKind } from '../config/schemas.ts';
import type { CollectableState } from '../world/types.ts';
import type { SpriteCache } from './sprite-cache.ts';

export const COLLECTABLE_COLORS: Readonly<Record<CollectableKind, string>> = {
  goldStar: '#ffd700',
  greenStar: '#32cd32',
  blueStar: '#1e90ff',
  purpleStar: '#c77dff',
  redRocket: '#ff5533',
  azureBomb: '#00bfff',
  starBlaster: '#ff9f1c',
  bullet: '#ffb347',
  ammoStorage: '#e0a060',
  bulletPack: '#ffc870',
  weldingSet: '#7fffd4',
  hullPlate: '#b0c4de',
  shieldUpgrade: '#66ccff',
  batteryPack: '#ff7ae0',
  batteryBank: '#d65cff',
  saveToken: '#a3e635',
  loadToken: '#f9a8d4',
  structuralElements: '#c9d3e3',
  armourPlate: '#8fa3b8',
  shieldGeneratorPart: '#4fc3f7',
  engineParts: '#ffa94d',
  starEnergy: '#9be7ff',
  alienLaser: '#7cfc00',
};

const POP_TIME = 0.35;
const TWINKLE_EVERY = 1.8;
const TWINKLE_TIME = 0.35;

export interface Motion {
  readonly dx: number;
  readonly dy: number;
  readonly scale: number;
  readonly rotate: number;
  /** Glow strength, 0 to 1. */
  readonly glow: number;
  /** Twinkle brightness, 0 to 1 (stars only). */
  readonly twinkle: number;
  /** Target ring progress, 0 to 1, or null (bombs only). */
  readonly ring: number | null;
}

/** Ease out with a small overshoot, so a new pickup pops into place. */
export function popScale(age: number): number {
  const t = Math.min(1, Math.max(0, age / POP_TIME));
  const c = 1.70158;
  return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2;
}

/** A stable per-item phase, so neighbouring pickups do not move in step. */
export const phaseOf = (id: number): number => ((id * 0.618034) % 1) * Math.PI * 2;

const isStar = (kind: CollectableKind): boolean =>
  kind === 'goldStar' || kind === 'greenStar' || kind === 'blueStar' || kind === 'purpleStar';

export function collectableMotion(kind: CollectableKind, age: number, phase: number, reduced: boolean): Motion {
  const ring = kind === 'azureBomb' ? (reduced ? null : (age % 1.2) / 1.2) : null;
  if (reduced) return { dx: 0, dy: 0, scale: 1, rotate: 0, glow: 0.6, twinkle: 0, ring };
  const pop = popScale(age);
  const glow = 0.55 + 0.35 * Math.sin(age * 3 + phase);
  if (kind === 'azureBomb') {
    return { dx: 0, dy: 0, scale: pop * (1 + 0.06 * Math.sin(age * 5 + phase)), rotate: 0, glow, twinkle: 0, ring };
  }
  const dy = Math.sin(age * 2.2 + phase) * 3;
  if (kind === 'redRocket') {
    return { dx: 0, dy, scale: pop, rotate: Math.sin(age * 3.1 + phase) * 0.18, glow, twinkle: 0, ring: null };
  }
  const cycle = (age + phase) % TWINKLE_EVERY;
  const twinkle = isStar(kind) && cycle < TWINKLE_TIME ? Math.sin((cycle / TWINKLE_TIME) * Math.PI) : 0;
  return { dx: 0, dy, scale: pop, rotate: Math.sin(age * 1.5 + phase) * 0.22, glow, twinkle, ring: null };
}

export class CollectablePainter {
  readonly #sprites: SpriteCache;

  constructor(sprites: SpriteCache) {
    this.#sprites = sprites;
  }

  draw(ctx: CanvasRenderingContext2D, item: CollectableState, radius: number, sprite: string, reduced: boolean): void {
    const color = COLLECTABLE_COLORS[item.kind];
    const m = collectableMotion(item.kind, item.age, phaseOf(item.id), reduced);
    const size = radius * 2.4;
    const x = item.pos.x + m.dx;
    const y = item.pos.y + m.dy;
    const fade = item.fadeIn > 0 ? 0.4 : 1;
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.globalCompositeOperation = 'lighter';
    const halo = size * 0.95 * m.scale;
    const g = ctx.createRadialGradient(x, y, 0, x, y, halo);
    g.addColorStop(0, `${color}${alphaHex(0.45 * m.glow)}`);
    g.addColorStop(1, `${color}00`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, halo, 0, Math.PI * 2);
    ctx.fill();
    if (m.ring !== null) {
      ctx.globalAlpha = fade * (1 - m.ring) * 0.8;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, radius * (1 + m.ring * 1.6), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(x, y);
    ctx.rotate(m.rotate);
    ctx.scale(m.scale, m.scale);
    const image = this.#sprites.get(sprite, color, size);
    if (image !== null) ctx.drawImage(image, -size / 2, -size / 2, size, size);
    else {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    if (m.twinkle > 0) this.#twinkle(ctx, x + radius * 0.55, y - radius * 0.55, radius * 0.7 * m.twinkle, fade * m.twinkle);
  }

  /** A four-point glint. */
  #twinkle(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r * 0.2, y - r * 0.2);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x + r * 0.2, y + r * 0.2);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r * 0.2, y + r * 0.2);
    ctx.lineTo(x - r, y);
    ctx.lineTo(x - r * 0.2, y - r * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

/** Two hex digits for an alpha of 0 to 1. */
export const alphaHex = (a: number): string =>
  Math.round(Math.min(1, Math.max(0, a)) * 255)
    .toString(16)
    .padStart(2, '0');
