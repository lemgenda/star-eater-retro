/**
 * The icons of projectiles in Modern and Retro (owner, 2026-12-24). Every icon
 * has a solid body, which is laid over the hit circle, and a nose, which is
 * turned along the flight. The skull has no nose and stays upright. Modern
 * draws vector icons, Retro the pixel bitmaps of the same subjects.
 */
import { pixelGridOf } from '../../../shared/visual-styles.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { ProjectileState } from '../world/types.ts';
import { RETRO_PROJECTILES } from './retro-projectiles.ts';
import type { SpriteCache } from './sprite-cache.ts';

/** Edge of the square every icon is drawn in; positions below use the same unit. */
const BOX = 512;
const DOWN_RIGHT = Math.PI / 4;
/** Raster pixels per arena unit, so a turned icon keeps clean edges. */
const DETAIL = 2;

interface IconShape {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  /** Where the icon's nose points; null keeps it upright. */
  readonly nose: number | null;
}

const ICONS = {
  'shot-teal': { x: 256, y: 150, r: 115, nose: -Math.PI / 2 },
  'shot-silver': { x: 345, y: 345, r: 85, nose: DOWN_RIGHT },
  'shot-blue': { x: 330, y: 330, r: 95, nose: DOWN_RIGHT },
  'shot-pink': { x: 350, y: 335, r: 145, nose: DOWN_RIGHT },
  'shot-meteor': { x: 335, y: 335, r: 165, nose: DOWN_RIGHT },
  'shot-big-meteor': { x: 340, y: 340, r: 130, nose: DOWN_RIGHT },
  'shot-skull': { x: 256, y: 256, r: 225, nose: null },
  'shot-missile': { x: 345, y: 345, r: 120, nose: DOWN_RIGHT },
  'shot-player': { x: 390, y: 375, r: 115, nose: DOWN_RIGHT },
} as const satisfies Readonly<Record<string, IconShape>>;

export type ProjectileIcon = keyof typeof ICONS;

const isIcon = (id: string): id is ProjectileIcon => Object.hasOwn(ICONS, id);

const BY_KIND = {
  burst: null,
  meteor: 'shot-meteor',
  bigMeteor: 'shot-big-meteor',
  skull: 'shot-skull',
  missile: 'shot-missile',
} as const satisfies Readonly<Record<ProjectileState['kind'], ProjectileIcon | null>>;

/** An enemy's shot has the icon of its ship's colour (`enemy-shooter-blue`), a boss projectile that of its kind. */
export function projectileIcon(shot: Pick<ProjectileState, 'kind' | 'skin'>): ProjectileIcon | null {
  if (shot.skin === null) return BY_KIND[shot.kind];
  const id = `shot-${shot.skin.slice(shot.skin.lastIndexOf('-') + 1)}`;
  return isIcon(id) ? id : null;
}

/** A shot to draw: where it is, the radius its body fills and where it flies. */
interface IconShot extends Vec2 {
  readonly radius: number;
  readonly heading: number;
}

/** How the vector icon lies when its body fills `radius`: its size, its turn, and the middle of the body as shares of the size. */
export function iconPlace(icon: ProjectileIcon, radius: number, heading: number): { size: number; angle: number; pivot: Vec2 } {
  const { x, y, r, nose } = ICONS[icon];
  return { size: (BOX * radius) / r, angle: nose === null ? 0 : heading - nose, pivot: { x: x / BOX, y: y / BOX } };
}

function drawVectorIcon(ctx: CanvasRenderingContext2D, sprites: Pick<SpriteCache, 'get'>, icon: ProjectileIcon, shot: IconShot, color: string): boolean {
  const { size, angle, pivot } = iconPlace(icon, shot.radius, shot.heading);
  // The skull has a colour of its own.
  const raster = sprites.get(icon, icon === 'shot-skull' ? '#ffffff' : color, size * DETAIL);
  if (raster === null) return false;
  ctx.save();
  ctx.translate(shot.x, shot.y);
  if (angle !== 0) ctx.rotate(angle);
  ctx.drawImage(raster, -pivot.x * size, -pivot.y * size, size, size);
  ctx.restore();
  return true;
}

/** Draws the bitmap for the nearest of eight directions, pixel for pixel on the grid. */
function drawPixelIcon(ctx: CanvasRenderingContext2D, sprites: Pick<SpriteCache, 'pixels'>, icon: ProjectileIcon, shot: IconShot, color: string, grid: number): boolean {
  const { right, downRight } = RETRO_PROJECTILES[icon];
  const step = Math.round(shot.heading / DOWN_RIGHT);
  const diagonal = downRight !== undefined && step % 2 !== 0;
  const art = diagonal ? downRight : right;
  const raster = sprites.pixels(art.rows, color);
  if (raster === null) return false;
  ctx.save();
  ctx.translate((Math.floor(shot.x / grid) + 0.5) * grid, (Math.floor(shot.y / grid) + 0.5) * grid);
  if (downRight !== undefined) ctx.rotate((diagonal ? step - 1 : step) * DOWN_RIGHT);
  ctx.drawImage(raster, -(art.x + 0.5) * grid, -(art.y + 0.5) * grid, raster.width * grid, raster.height * grid);
  ctx.restore();
  return true;
}

/** Draws an icon with its body on the hit circle; false in Futuristic, which has sheets of its own, and while the icon is not loaded. */
export function drawProjectileIcon(
  ctx: CanvasRenderingContext2D,
  sprites: Pick<SpriteCache, 'get' | 'pixels' | 'style'>,
  icon: ProjectileIcon,
  shot: IconShot,
  color: string,
): boolean {
  if (sprites.style === 'futuristic') return false;
  const grid = pixelGridOf(sprites.style);
  return grid === null ? drawVectorIcon(ctx, sprites, icon, shot, color) : drawPixelIcon(ctx, sprites, icon, shot, color, grid);
}
