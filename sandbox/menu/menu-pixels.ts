/** The round menu of Retro: its rings and icons as pixels, two pixels of the menu for each. */
import { iconUrl, type MenuIcon } from './menu-icons.ts';
import { BOX, middleOf, type Band, type Segment } from './menu-geometry.ts';

export interface PixelSegment extends Segment {
  readonly icon: MenuIcon;
  readonly lit: boolean;
  /** Pixels across its icon. */
  readonly iconSize: number;
}

const COLOUR = { ground: '#160c2c', segment: '#2a1a4a', light: '#6b32a0', hover: '#4a2a80', line: '#ffd23f', dim: '#a87d1c', hub: '#35d6c8' } as const;
export const PIXELS = BOX / 2;
const HALF = PIXELS / 2;
/** An icon is drawn this much larger, and each pixel takes the share that is covered. */
const FINE = 8;
const COVERED = 115;

/** The colour of a pixel, or null where the menu is open; `hot` is the segment under the pointer. */
export function pixelColour(x: number, y: number, band: Band, segments: readonly PixelSegment[], hot: number): string | null {
  const [dx, dy] = [x + 0.5 - HALF, y + 0.5 - HALF];
  const radius = Math.hypot(dx, dy);
  const [inner, outer] = [band.inner / 2, band.outer / 2];
  if (radius > outer || radius < inner) return null;
  if (inner === 0) return radius > outer - 2 ? COLOUR.hub : hot === 0 ? COLOUR.hover : COLOUR.ground;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
  const from = ({ mid }: Segment): number => ((((angle - mid + 540) % 360) + 360) % 360) - 180;
  const at = segments.findIndex((segment) => Math.abs(from(segment)) < segment.width / 2);
  const segment = segments[at];
  if (segment === undefined) return null;
  // To the nearer end of the segment, in pixels along the curve.
  const end = ((segment.width / 2 - Math.abs(from(segment))) * Math.PI * radius) / 180;
  if (end < 0.8) return null;
  if (radius > outer - 1.2 || radius < inner + 1.2 || end < 1.9) return segment.lit ? COLOUR.line : COLOUR.dim;
  if (at === hot) return COLOUR.light;
  if (!segment.lit) return COLOUR.segment;
  // The beam of light: a few pixels, then every second one, then all of them.
  const third = Math.floor(((from(segment) + segment.width / 2) / segment.width) * 3);
  const on = third === 2 || (third === 1 ? (x + y) % 2 === 0 : x % 2 === 0 && y % 2 === 0);
  return on ? COLOUR.light : COLOUR.segment;
}

type Pixel = readonly [x: number, y: number];
const drawn = new Map<string, Promise<readonly Pixel[]>>();

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (ctx === null) throw new Error('The browser offers no canvas for the menu.');
  return ctx;
}

async function readIcon(icon: MenuIcon, size: number): Promise<readonly Pixel[]> {
  const picture = new Image();
  picture.src = iconUrl(icon);
  await picture.decode();
  const canvas = document.createElement('canvas');
  const wide = size * FINE;
  canvas.width = wide;
  canvas.height = wide;
  const ctx = context(canvas);
  ctx.drawImage(picture, 0, 0, wide, wide);
  const { data } = ctx.getImageData(0, 0, wide, wide);
  const pixels: Pixel[] = [];
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let cover = 0;
      for (let v = 0; v < FINE; v += 1) for (let u = 0; u < FINE; u += 1) cover += data[((y * FINE + v) * wide + x * FINE + u) * 4 + 3] ?? 0;
      if (cover / FINE ** 2 > COVERED) pixels.push([x, y]);
    }
  }
  return pixels;
}

function iconPixels(icon: MenuIcon, size: number): Promise<readonly Pixel[]> {
  const key = `${icon} ${String(size)}`;
  const known = drawn.get(key) ?? readIcon(icon, size);
  drawn.set(key, known);
  return known;
}

/** Paints one ring; the icon of the `hot` segment makes room for its name. `current` tells whether this is still wanted. */
export async function paintPixels(canvas: HTMLCanvasElement, band: Band, segments: readonly PixelSegment[], hot: number, current: () => boolean): Promise<void> {
  const icons = await Promise.all(segments.map(({ icon, iconSize }) => iconPixels(icon, iconSize)));
  if (!current()) return;
  const ctx = context(canvas);
  ctx.clearRect(0, 0, PIXELS, PIXELS);
  for (let y = 0; y < PIXELS; y += 1) {
    for (let x = 0; x < PIXELS; x += 1) {
      const colour = pixelColour(x, y, band, segments, hot);
      if (colour === null) continue;
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.fillStyle = COLOUR.line;
  const middle = band.inner === 0 ? 0 : middleOf(band) / 2;
  segments.forEach(({ mid, iconSize }, at) => {
    if (at === hot) return;
    const angle = ((mid - 90) * Math.PI) / 180;
    const left = Math.round(HALF + Math.cos(angle) * middle - iconSize / 2);
    const top = Math.round(HALF + Math.sin(angle) * middle - iconSize / 2);
    for (const [x, y] of icons[at] ?? []) ctx.fillRect(left + x, top + y, 1, 1);
  });
}
