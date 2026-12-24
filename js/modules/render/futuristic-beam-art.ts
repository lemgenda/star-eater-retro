/**
 * The prepared Futuristic beam of each enemy colour. The strip is repeated
 * along the beam and scaled so that its bright core is as wide as the beam
 * the data describes; hits keep coming from gameplay data only.
 */
import type { BeamState } from '../world/types.ts';
import type { SpriteCache } from './sprite-cache.ts';

/** Height of the bright core in the strip, in source pixels. */
const CORE = 14;
/** Source row of the core's centre, where it is not the middle of the strip. */
const CORE_ROW: Readonly<Record<string, number>> = { teal: 55 };
const MIDDLE_ROW = 64;

/** Logical sprite id of the beam a ship with sprite `skin` fires. */
export const beamSprite = (skin: string): string => `beam-${skin}`;

/** Draws a live beam from its origin along its angle; false while it has no prepared image. */
export function drawBeamArt(ctx: CanvasRenderingContext2D, sprites: Pick<SpriteCache, 'image'>, beam: BeamState): boolean {
  if (beam.skin === null) return false;
  const image = sprites.image(beamSprite(beam.skin));
  if (image === null) return false;
  const row = CORE_ROW[beam.skin.slice(beam.skin.lastIndexOf('-') + 1)] ?? MIDDLE_ROW;
  const scale = beam.width / CORE;
  const tile = image.naturalWidth * scale;
  ctx.save();
  ctx.translate(beam.origin.x, beam.origin.y);
  ctx.rotate(beam.angle);
  for (let x = 0; x < beam.length; x += tile) {
    const part = Math.min(1, (beam.length - x) / tile);
    ctx.drawImage(
      image,
      0, 0, image.naturalWidth * part, image.naturalHeight,
      x, -row * scale, tile * part, image.naturalHeight * scale,
    );
  }
  ctx.restore();
  return true;
}
