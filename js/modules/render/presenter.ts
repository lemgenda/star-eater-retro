/**
 * The presenter contract: a presenter turns world state (and the effects
 * the events produced) into draw calls for one group of layers. It reads
 * the world and never changes it. The renderer calls its presenters in
 * layer order (guide 8.13).
 */
import type { Vec2 } from '../core/vec2.ts';
import type { Body, World } from '../world/types.ts';
import type { PaintFrame } from './player-painter.ts';

export interface Frame extends PaintFrame {
  readonly world: World;
  /** Seconds since the previous rendered frame (0 when paused). */
  readonly dt: number;
  /** A body's position, interpolated between simulation steps. */
  readonly at: (body: Body) => Vec2;
}

export interface Presenter {
  draw(frame: Frame): void;
  /** Forgets per-entity memory when no world is shown. */
  reset(): void;
}

/** Warning colour of every telegraph: dashed and hatched, never colour alone. */
export const TELEGRAPH = '#ffcc33';
export const DANGER = '#ff3355';

export function dot(ctx: CanvasRenderingContext2D, p: Vec2, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
}
