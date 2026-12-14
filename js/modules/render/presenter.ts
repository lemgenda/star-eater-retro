/**
 * A presenter turns world state into draw calls for one layer of the
 * arena (spec 20.1). The renderer runs its presenters in a fixed order,
 * back to front; a presenter only reads the world, never changes it.
 */
import type { Vec2 } from '../core/vec2.ts';
import type { Body, World } from '../world/types.ts';

/** What a painter needs to draw one frame. */
export interface PaintFrame {
  readonly ctx: CanvasRenderingContext2D;
  readonly time: number;
  readonly reducedMotion: boolean;
  /** Arena units per pixel when the style draws on a pixel grid (Stage 9); absent for a smooth style. */
  readonly grid?: number;
}

/** Everything a presenter needs for one frame. */
export interface DrawFrame extends PaintFrame {
  /** Seconds since the last frame (0 when the frame is redrawn without time passing). */
  readonly dt: number;
  /** A body's position interpolated between the last two ticks. */
  readonly at: (b: Body) => Vec2;
  /** Arena size in logical units. */
  readonly width: number;
  readonly height: number;
}

export interface Presenter {
  draw(frame: DrawFrame, world: World): void;
  /** Drops per-run state (trails, particles) when no world is shown. */
  reset?(): void;
}

/** Warning colour of telegraphs (spec 9.2). */
export const TELEGRAPH = '#ffcc33';
/** Colour of live hazards and enemy beams. */
export const DANGER = '#ff3355';

/** The pixel font of the UI (Press Start 2P), at its native 8 px or a multiple on a pixel grid. */
const FONT_NATIVE_PX = 8;

/** The arena font at `size` arena units; on a pixel grid at least one native font size, so it stays legible. */
export function arenaFont(f: PaintFrame, size: number): string {
  const px = f.grid === undefined ? size : Math.max(size, FONT_NATIVE_PX * f.grid);
  return `${String(px)}px "Press Start 2P", monospace`;
}

/** A filled circle. */
export function dot(ctx: CanvasRenderingContext2D, p: Vec2, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
}
