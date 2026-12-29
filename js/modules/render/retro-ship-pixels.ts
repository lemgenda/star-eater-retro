/**
 * The ship of Retro: the SVG ship of Modern turned into pixel art on a canvas.
 * Each pixel takes the colour that fills most of its square, and one dark pixel
 * runs round the whole ship.
 */

/** Pixels along each side of the ship's picture. */
export const RETRO_SHIP_PIXELS = 66;
/** Samples along each side of one pixel. */
const SAMPLES = 8;
const INK = 0x05060f;
/** The sum of the three channels under which a colour counts as the outline of the art. */
const DARK = 150;
/** The outline counts for less, so that thin lines do not eat the ship. */
const INK_WEIGHT = 0.62;
/** A pixel stays empty when more of its samples than this are. */
const MOST_EMPTY = SAMPLES * SAMPLES * 0.53;

/** The colours of the pixels, row by row; -1 is empty. `data` holds the art at `SAMPLES` times the size. */
export function shipPixels(data: Uint8ClampedArray, size: number = RETRO_SHIP_PIXELS): number[] {
  const at = (index: number): number => data[index] ?? 0;
  const pixels: number[] = [];
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const weights = new Map<number, number>();
      let empty = 0;
      for (let sample = 0; sample < SAMPLES * SAMPLES; sample++) {
        const y = row * SAMPLES + Math.floor(sample / SAMPLES);
        const index = (y * size * SAMPLES + column * SAMPLES + (sample % SAMPLES)) * 4;
        if (at(index + 3) < 128) {
          empty += 1;
          continue;
        }
        const [red, green, blue] = [at(index), at(index + 1), at(index + 2)];
        const ink = red + green + blue < DARK;
        const colour = ink ? INK : red * 65536 + green * 256 + blue;
        weights.set(colour, (weights.get(colour) ?? 0) + (ink ? INK_WEIGHT : 1));
      }
      const heaviest = [...weights].reduce((best, entry) => (entry[1] > best[1] ? entry : best), [-1, 0]);
      pixels.push(empty > MOST_EMPTY ? -1 : heaviest[0]);
    }
  }
  return outlined(pixels, size);
}

function outlined(pixels: readonly number[], size: number): number[] {
  const coloured = (x: number, y: number): boolean => {
    const colour = x < 0 || y < 0 || x >= size || y >= size ? -1 : pixels[y * size + x] ?? -1;
    return colour !== -1 && colour !== INK;
  };
  return pixels.map((colour, index) => {
    if (colour !== -1) return colour;
    const x = index % size;
    const y = Math.floor(index / size);
    return coloured(x - 1, y) || coloured(x + 1, y) || coloured(x, y - 1) || coloured(x, y + 1) ? INK : -1;
  });
}

function canvasOf(size: number): { readonly canvas: HTMLCanvasElement; readonly ctx: CanvasRenderingContext2D | null } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true }) };
}

/** The picture as a canvas of `size` pixels a side; the picture itself where the browser gives no canvas. */
export function pixelShip(picture: HTMLImageElement, size: number = RETRO_SHIP_PIXELS): HTMLImageElement | HTMLCanvasElement {
  const large = size * SAMPLES;
  const source = canvasOf(large);
  const { canvas, ctx } = canvasOf(size);
  if (source.ctx === null || ctx === null) return picture;
  source.ctx.drawImage(picture, 0, 0, large, large);
  shipPixels(source.ctx.getImageData(0, 0, large, large).data, size).forEach((colour, index) => {
    if (colour === -1) return;
    ctx.fillStyle = `#${colour.toString(16).padStart(6, '0')}`;
    ctx.fillRect(index % size, Math.floor(index / size), 1, 1);
  });
  return canvas;
}
