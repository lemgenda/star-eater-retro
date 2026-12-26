/** Shapes that follow a curve: arms, hoses, horns, trails and beams. */
import { INK, mix, type Kit } from './kit.ts';

interface Outline {
  readonly upper: readonly number[];
  readonly lower: readonly number[];
}

type Spot = readonly [x: number, y: number];

const spotAt = (spots: readonly Spot[], i: number): Spot => spots[Math.max(0, Math.min(spots.length - 1, i))] ?? [0, 0];

/** A smooth line through the points, in `steps` pieces. */
export function curve(points: readonly number[], steps: number): Spot[] {
  const knots: Spot[] = [];
  for (let i = 0; i + 1 < points.length; i += 2) knots.push([points[i] ?? 0, points[i + 1] ?? 0]);
  const last = knots.length - 1;
  return Array.from({ length: steps + 1 }, (_, i): Spot => {
    const u = i / steps * last;
    const at = Math.min(last - 1, Math.floor(u));
    const f = u - at;
    const [a, b, c, d] = [spotAt(knots, at - 1), spotAt(knots, at), spotAt(knots, at + 1), spotAt(knots, at + 2)];
    const along = (z: 0 | 1): number =>
      0.5 * (2 * b[z] + (c[z] - a[z]) * f + (2 * a[z] - 5 * b[z] + 4 * c[z] - d[z]) * f * f + (3 * b[z] - a[z] - 3 * c[z] + d[z]) * f * f * f);
    return [along(0), along(1)];
  });
}

/** Both sides of a curve that is `width(i)` thick at piece `i`; the lower side runs with the upper one. */
function outline(spots: readonly Spot[], width: (i: number) => number): Outline {
  const upper: number[] = [];
  const lower: number[] = [];
  spots.forEach(([x, y], i) => {
    const before = spotAt(spots, i - 1);
    const after = spotAt(spots, i + 1);
    const length = Math.max(Number.EPSILON, Math.hypot(after[0] - before[0], after[1] - before[1]));
    const nx = -(after[1] - before[1]) / length * width(i);
    const ny = (after[0] - before[0]) / length * width(i);
    upper.push(x + nx, y + ny);
    lower.push(x - nx, y - ny);
  });
  return { upper, lower };
}

/** The points of a side from its end to its start. */
function backwards(side: readonly number[]): number[] {
  const points: number[] = [];
  for (let i = side.length - 2; i >= 0; i -= 2) points.push(side[i] ?? 0, side[i + 1] ?? 0);
  return points;
}

export interface LimbLook {
  readonly pieces?: number;
  /** Pieces between two rings; 0 for a smooth limb. */
  readonly rings?: number;
  /** The colour of the lights along the dark side. */
  readonly light?: string;
}

/** A limb that gets thinner from `from` to `to`, with a dark and a lit side. */
export function limb(k: Kit, points: readonly number[], from: number, to: number, [dark, lit]: readonly [string, string], look: LimbLook = {}): void {
  const { pieces = 22, rings = 2, light } = look;
  const spots = curve(points, pieces);
  const width = (i: number): number => mix(from, to, i / pieces);
  const { upper, lower } = outline(spots, width);
  const middle = outline(spots, (i) => width(i) * 0.1).upper;
  k.poly(dark, [...upper, ...backwards(lower)]);
  k.poly(lit, [...upper, ...backwards(middle)], 0);
  if (rings > 0) {
    for (let i = 1; i < pieces; i += rings) k.line(INK, 0.9, [...upper.slice(i * 2, i * 2 + 2), ...lower.slice(i * 2, i * 2 + 2)]);
  }
  if (light === undefined) return;
  for (let i = 2; i < pieces - 1; i += 3) {
    const [x, y] = spotAt(spots, i);
    k.oval(light, mix(lower[i * 2] ?? x, x, 0.35), mix(lower[i * 2 + 1] ?? y, y, 0.35), Math.max(1.1, width(i) * 0.2));
  }
}

/** A trail of smoke that thins out toward its start. */
export function trail(k: Kit, points: readonly number[], width: number, color: string, opacity = 1): void {
  const pieces = 18;
  const { upper, lower } = outline(curve(points, pieces), (i) => width * (0.2 + 0.8 * i / pieces) * (1 + 0.25 * Math.sin(i * 1.7)));
  k.fade(opacity * 0.9, () => { k.poly(color, [...upper, ...backwards(lower)], 0); });
}

export function beam(k: Kit, x1: number, y1: number, x2: number, y2: number, color: string, width = 5): void {
  const points = [x1, y1, x2, y2];
  k.fade(0.35, () => { k.line(color, width * 2, points); });
  k.line(color, width, points);
  k.line('#ffffff', width * 0.4, points);
}
