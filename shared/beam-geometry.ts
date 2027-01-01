/** Pure geometry shared by the sandbox beam preview and its regression tests. */
export interface BeamPoint {
  readonly x: number;
  readonly y: number;
}

export interface BeamCircle {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface BeamRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface BeamBand {
  readonly y: number;
  readonly height: number;
  readonly gapX: number;
  readonly gapWidth: number;
}

/** Distance from a point to a finite segment, including both end caps. */
export function distancePointToSegment(point: BeamPoint, from: BeamPoint, to: BeamPoint): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(point.x - from.x, point.y - from.y);
  const t = Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared));
  return Math.hypot(point.x - (from.x + t * dx), point.y - (from.y + t * dy));
}

/** First distance along a finite beam segment that enters a circle, or null. */
export function nearestCircleEntry(from: BeamPoint, to: BeamPoint, circle: BeamCircle): number | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;
  const ux = dx / length;
  const uy = dy / length;
  const ox = circle.x - from.x;
  const oy = circle.y - from.y;
  const along = ox * ux + oy * uy;
  const perpendicularSquared = ox * ox + oy * oy - along * along;
  if (perpendicularSquared > circle.radius * circle.radius) return null;
  const half = Math.sqrt(Math.max(0, circle.radius * circle.radius - perpendicularSquared));
  // The circle lies behind the start: the segment leads away from it.
  if (along + half < 0) return null;
  const entry = Math.max(0, along - half);
  // Match production collision resolution when a segment ends at the target's entry point.
  return entry <= length + 1e-6 ? Math.min(entry, length) : null;
}


/** First distance along a finite segment that enters an axis-aligned rectangle, or null. */
export function nearestRectEntry(from: BeamPoint, to: BeamPoint, rect: BeamRect): number | null {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) return null;
  let low = 0;
  let high = 1;
  const axis = (origin: number, delta: number, min: number, max: number): boolean => {
    if (Math.abs(delta) < 1e-9) return origin >= min && origin <= max;
    const a = (min - origin) / delta;
    const b = (max - origin) / delta;
    low = Math.max(low, Math.min(a, b));
    high = Math.min(high, Math.max(a, b));
    return low <= high;
  };
  return axis(from.x, dx, rect.x, rect.x + rect.width)
    && axis(from.y, dy, rect.y, rect.y + rect.height)
    && high >= 0 && low <= 1
    ? Math.max(0, low) * length
    : null;
}

/** First distance into the solid part of a horizontal band, expanded by beam half-width. */
export function nearestBandEntry(from: BeamPoint, to: BeamPoint, band: BeamBand, padding = 0): number | null {
  const top = band.y - band.height / 2 - padding;
  const height = band.height + padding * 2;
  const left = band.gapX > 0
    ? nearestRectEntry(from, to, {
      x: -padding,
      y: top,
      width: band.gapX + padding,
      height,
    })
    : null;
  const right = nearestRectEntry(from, to, {
    x: band.gapX + band.gapWidth - padding,
    y: top,
    width: Infinity,
    height,
  });
  if (left === null) return right;
  if (right === null) return left;
  return Math.min(left, right);
}

/** Point at a clamped distance from the segment's start. */
export function pointAlongSegment(from: BeamPoint, to: BeamPoint, distance: number): BeamPoint {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length === 0) return from;
  const ratio = Math.max(0, Math.min(1, distance / length));
  return { x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio };
}
