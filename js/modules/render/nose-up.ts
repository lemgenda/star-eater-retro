/** Ship art that points up, drawn in ship space, where the nose lies on +x. */
import { MODERN_SHIP_SPAN } from '../../../shared/modern-ship-span.ts';
import { pixelGridOf } from '../../../shared/visual-styles.ts';
import type { ShipArt } from './modern-ship-pictures.ts';

/** A pixel of a Retro ship is one cell of the arena's pixel grid. */
export function drawNoseUp(ctx: CanvasRenderingContext2D, image: ShipArt, shipSize: number): void {
  const grid = pixelGridOf('retro') ?? 1;
  const size = image instanceof HTMLCanvasElement ? image.width * grid : shipSize * MODERN_SHIP_SPAN;
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.restore();
}
