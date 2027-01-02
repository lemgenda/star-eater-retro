/**
 * Arena cues drawn over the play field (project audit, UX plans 6.1 steps
 * 2 and 4, 6.2 step 7): a marker on the nearest arena edge for each rare
 * pickup (`collectables.rareCue`), the pickups a clear's sweep collects
 * flying to the ship, and in an Endless survival mission a thin line around
 * the arena that fills with the time survived. They only read the world
 * and the effects.
 */
import type { Vec2 } from '../core/vec2.ts';
import { surviveLeft } from '../endless/mission-flow.ts';
import type { World } from '../world/types.ts';
import { COLLECTABLE_COLORS } from './collectable-painter.ts';
import type { Flyer } from './effects.ts';

const RING_INSET = 3;
const RING_COLOR = 'rgba(127, 212, 255, 0.7)';
const FLYER_SIZE = 8;

/**
 * The marker, in arena units from the edge inwards: an open arrowhead, whole
 * inside the field. A filled one in the edge looked like a pickup lying outside.
 */
export const MARKER_SHAPE: readonly (readonly [number, number])[] = [[24, 0], [12, -14], [5, -14], [15, 0], [5, 14], [12, 14]];

export interface EdgeMark {
  /** The point on the arena edge nearest the pickup. */
  readonly at: Vec2;
  /** Direction from the edge into the arena, toward the pickup, in radians. */
  readonly angle: number;
}

/** Where the marker for a pickup at `p` sits on a `w` by `h` arena. */
export function edgeMark(p: Vec2, w: number, h: number): EdgeMark {
  const top = { gap: p.y, mark: { at: { x: p.x, y: 0 }, angle: Math.PI / 2 } };
  const edges = [
    { gap: h - p.y, mark: { at: { x: p.x, y: h }, angle: -Math.PI / 2 } },
    { gap: p.x, mark: { at: { x: 0, y: p.y }, angle: 0 } },
    { gap: w - p.x, mark: { at: { x: w, y: p.y }, angle: Math.PI } },
  ];
  let best = top;
  for (const edge of edges) if (edge.gap < best.gap) best = edge;
  return best.mark;
}

/** Share of a survival mission's time survived, 0 to 1; null outside one in play. */
export function surviveShare(world: World): number | null {
  const mission = world.run.plan.mission;
  if (mission?.id !== 'survive' || world.flow.phase !== 'active') return null;
  return 1 - surviveLeft(world) / mission.goal;
}

/**
 * The inset outline of the arena as a polyline, clockwise from the top
 * centre, cut after `share` of its length.
 */
export function outline(share: number, w: number, h: number): Vec2[] {
  const x0 = RING_INSET;
  const y0 = RING_INSET;
  const x1 = w - RING_INSET;
  const y1 = h - RING_INSET;
  const corners: readonly Vec2[] = [
    { x: (x0 + x1) / 2, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
    { x: x0, y: y0 },
    { x: (x0 + x1) / 2, y: y0 },
  ];
  const perimeter = 2 * (x1 - x0) + 2 * (y1 - y0);
  let left = perimeter * Math.min(1, Math.max(0, share));
  const points: Vec2[] = [];
  let prev: Vec2 | undefined;
  for (const corner of corners) {
    if (prev === undefined) {
      points.push(corner);
      prev = corner;
      continue;
    }
    const leg = Math.hypot(corner.x - prev.x, corner.y - prev.y);
    if (left <= leg) {
      const t = leg === 0 ? 0 : left / leg;
      points.push({ x: prev.x + (corner.x - prev.x) * t, y: prev.y + (corner.y - prev.y) * t });
      return points;
    }
    points.push(corner);
    left -= leg;
    prev = corner;
  }
  return points;
}

export function drawSurviveRing(ctx: CanvasRenderingContext2D, world: World, w: number, h: number): void {
  const share = surviveShare(world);
  if (share === null || share <= 0) return;
  const [first, ...rest] = outline(share, w, h);
  if (first === undefined) return;
  ctx.save();
  ctx.strokeStyle = RING_COLOR;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (const p of rest) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  ctx.restore();
}

/** Markers blink twice a second like an expiring pickup; with Reduce motion they stay lit. */
export function drawRareMarkers(ctx: CanvasRenderingContext2D, world: World, time: number, reducedMotion: boolean): void {
  if (!reducedMotion && Math.floor(time * 4) % 2 === 1) return;
  const rare = world.config.rules.collectables.rareCue;
  const { width: w, height: h } = world.config.rules.arena;
  for (const c of world.collectables) {
    if (c.dead || !rare.includes(c.kind)) continue;
    const mark = edgeMark(c.pos, w, h);
    ctx.save();
    ctx.translate(mark.at.x, mark.at.y);
    ctx.rotate(mark.angle);
    ctx.fillStyle = COLLECTABLE_COLORS[c.kind];
    ctx.strokeStyle = '#05060f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [x, y] of MARKER_SHAPE) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/** Where a flyer is now: eased from where it lay to the ship. */
export function flyerPos(f: Flyer, ship: Vec2): Vec2 {
  const t = 1 - Math.max(0, f.life) / f.max;
  const eased = t * t;
  return { x: f.from.x + (ship.x - f.from.x) * eased, y: f.from.y + (ship.y - f.from.y) * eased };
}

export function drawFlyers(ctx: CanvasRenderingContext2D, flyers: readonly Flyer[], ship: Vec2): void {
  for (const f of flyers) {
    const p = flyerPos(f, ship);
    ctx.fillStyle = f.color;
    ctx.fillRect(p.x - FLYER_SIZE / 2, p.y - FLYER_SIZE / 2, FLYER_SIZE, FLYER_SIZE);
  }
}
