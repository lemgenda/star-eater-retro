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
  const entry = Math.max(0, along - Math.sqrt(Math.max(0, circle.radius * circle.radius - perpendicularSquared)));
  return entry <= length ? entry : null;
}

/** Point at a clamped distance from the segment's start. */
export function pointAlongSegment(from: BeamPoint, to: BeamPoint, distance: number): BeamPoint {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  if (length === 0) return from;
  const ratio = Math.max(0, Math.min(1, distance / length));
  return { x: from.x + (to.x - from.x) * ratio, y: from.y + (to.y - from.y) * ratio };
}
