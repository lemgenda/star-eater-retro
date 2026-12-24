/**
 * The prepared Futuristic beam of each enemy colour. The strip is repeated
 * along the beam and scaled so that its bright core is as wide as the beam
 * the data describes; hits keep coming from gameplay data only.
 */
import type { Vec2 } from '../core/vec2.ts';
import type { BeamState } from '../world/types.ts';
import type { SpriteCache } from './sprite-cache.ts';

/** Height of the bright core in the strip, in source pixels. */
const CORE = 14;
/** Source row of the core's centre, where it is not the middle of the strip. */
const CORE_ROW: Readonly<Record<string, number>> = { teal: 55 };
const MIDDLE_ROW = 64;

/** Logical sprite id of the beam a ship with sprite `skin` fires. */
export const beamSprite = (skin: string): string => `beam-${skin}`;

/** Repeats a beam strip from `from` along `angle`; `row` is the source row that lies on the line. */
export function drawStrip(ctx: CanvasRenderingContext2D, image: HTMLImageElement, from: Vec2, angle: number, length: number, scale: number, row: number): void {
  const tile = image.naturalWidth * scale;
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(angle);
  for (let x = 0; x < length; x += tile) {
    const part = Math.min(1, (length - x) / tile);
    ctx.drawImage(
      image,
      0, 0, image.naturalWidth * part, image.naturalHeight,
      x, -row * scale, tile * part, image.naturalHeight * scale,
    );
  }
  ctx.restore();
}

/** Draws a live beam from its origin along its angle; false while it has no prepared image. */
export function drawBeamArt(ctx: CanvasRenderingContext2D, sprites: Pick<SpriteCache, 'image'>, beam: BeamState): boolean {
  if (beam.skin === null) return false;
  const image = sprites.image(beamSprite(beam.skin));
  if (image === null) return false;
  const row = CORE_ROW[beam.skin.slice(beam.skin.lastIndexOf('-') + 1)] ?? MIDDLE_ROW;
  drawStrip(ctx, image, beam.origin, beam.angle, beam.length, beam.width / CORE, row);
  return true;
}
