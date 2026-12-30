/** The shape of the round menu, in a box of 460 by 460: the hub, the ring with the pages and the fan with the parts. */

export interface Band {
  readonly inner: number;
  readonly outer: number;
}

export interface Segment {
  /** Degrees clockwise from the top. */
  readonly mid: number;
  readonly width: number;
}

export type MenuState = 'closed' | 'open' | 'mini';

export const BOX = 460;
const MIDDLE = BOX / 2;
export const BANDS = {
  hub: { inner: 0, outer: 58 },
  ring: { inner: 82, outer: 134 },
  fan: { inner: 152, outer: 206 },
} as const satisfies Readonly<Record<string, Band>>;

/** The most one part takes, and what all of them together may take. */
const WIDEST = 34;
const FAN = 342;
/** What each end of a segment leaves free, in degrees at a radius of 1. */
const GAP = 36;
/** A screen this small, or smaller, is a phone. */
const PHONE = 500;
/** From the middle of the open menu to its edge, with a little air. */
const REACH = 210;
const AIR = 6;

export const middleOf = ({ inner, outer }: Band): number => (inner + outer) / 2;

export function pointAt(radius: number, degrees: number): readonly [number, number] {
  const angle = ((degrees - 90) * Math.PI) / 180;
  return [MIDDLE + radius * Math.cos(angle), MIDDLE + radius * Math.sin(angle)];
}

const text = (radius: number, degrees: number): string => pointAt(radius, degrees).map((n) => n.toFixed(1)).join(' ');

/** The outline of the share `from` to `to` of a segment. */
export function segmentPath(band: Band, { mid, width }: Segment, from = 0, to = 1): string {
  const gap = GAP / middleOf(band);
  const start = mid - width / 2 + gap;
  const span = width - 2 * gap;
  const [a, b] = [start + span * from, start + span * to];
  return `M${text(band.outer, a)}A${String(band.outer)} ${String(band.outer)} 0 0 1 ${text(band.outer, b)}L${text(band.inner, b)}A${String(band.inner)} ${String(band.inner)} 0 0 0 ${text(band.inner, a)}Z`;
}

/** The segments of `count` parts, around the direction of their page. */
export function fanSegments(count: number, direction: number): Segment[] {
  const width = Math.min(WIDEST, FAN / count);
  return Array.from({ length: count }, (_, i) => ({ mid: direction + (i - (count - 1) / 2) * width, width }));
}

/** The curves the lines of a name stand on; in the lower half they run the other way, so nothing stands on its head. */
export function nameCurves(band: Band, mid: number, lines: number, size: number, capital: number): string[] {
  const around = ((mid % 360) + 360) % 360;
  const below = around > 90.5 && around < 269.5;
  return Array.from({ length: lines }, (_, i) => {
    const line = ((lines - 1) / 2 - i) * (size + 3) * (below ? -1 : 1);
    const radius = middleOf(band) + line + (below ? 1 : -1) * size * capital;
    const [a, b] = below ? [mid + 44, mid - 44] : [mid - 44, mid + 44];
    return `M${text(radius, a)}A${radius.toFixed(1)} ${radius.toFixed(1)} 0 0 ${below ? '0' : '1'} ${text(radius, b)}`;
  });
}

/** A name on one line, or on the two that share it best when one line has no room. */
export function nameLines(name: string, letters: number): string[] {
  const words = name.split(' ');
  if (name.length <= letters || words.length === 1) return [name];
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  const longest = (lines: readonly string[]): number => Math.max(...lines.map(({ length }) => length));
  return splits.reduce((best, split) => (longest(split) < longest(best) ? split : best));
}

/** Where the middle of the menu stands on the screen, and how large it is. */
export function menuPlace(state: MenuState, width: number, height: number): { x: number; y: number; scale: number } {
  const phone = Math.min(width, height) <= PHONE;
  if (state === 'open') {
    const scale = Math.min(1, (Math.min(width, height) - 2 * AIR) / (2 * REACH));
    const at = Math.max(AIR + REACH * scale, phone ? 0 : MIDDLE + AIR);
    return { x: at, y: at, scale };
  }
  const [at, scale] = state === 'closed' ? (phone ? [46, 0.62] : [62, 1 / 1.3]) : phone ? [58, 0.25] : [84, 0.36];
  return { x: at, y: at, scale };
}
