/**
 * The marks of a pair of mini bosses, for every style: a reticle around the
 * one that takes the damage, a dashed ring around the next one, and the hull
 * that each has left.
 */
import type { Vec2 } from '../core/vec2.ts';
import type { BossState, World } from '../world/types.ts';

export const TARGET_COLOUR = '#ffd700';
export const HULL_COLOUR = '#ff6b6b';
export const HULL_BACK = '#1f2937';
const BAR_HEIGHT = 5;

export interface TargetMark {
  readonly at: Vec2;
  readonly radius: number;
  readonly marked: boolean;
  readonly next: boolean;
  readonly bar: { readonly x: number; readonly y: number; readonly width: number; readonly height: number; readonly left: number };
}

/** The marks to draw; none without a pair. `at` gives the place a boss is drawn at. */
export function targetMarks(world: World, at: (boss: BossState) => Vec2): TargetMark[] {
  const { target } = world;
  if (target === null) return [];
  return world.bosses.filter((b) => !b.dead).map((b) => {
    const p = at(b);
    const { size } = b.def;
    return {
      at: p,
      radius: size * 0.72,
      marked: target.boss === b.id,
      next: target.next === b.id && target.boss !== b.id,
      bar: { x: p.x - size / 2, y: p.y + size * 0.82, width: size, height: BAR_HEIGHT, left: Math.max(0, b.hp / b.maxHp) },
    };
  });
}

/** Four arcs with a tick outside each gap, as an SVG path. */
export function reticlePath({ at, radius }: TargetMark): string {
  const point = (angle: number, r: number): string => `${(at.x + Math.cos(angle) * r).toFixed(1)} ${(at.y + Math.sin(angle) * r).toFixed(1)}`;
  return [0, 1, 2, 3].map((quarter) => {
    const middle = (quarter * Math.PI) / 2 + Math.PI / 4;
    const reach = Math.PI / 6;
    const tick = (quarter * Math.PI) / 2;
    const r = radius.toFixed(1);
    return `M${point(middle - reach, radius)}A${r} ${r} 0 0 1 ${point(middle + reach, radius)}M${point(tick, radius - 5)}L${point(tick, radius + 5)}`;
  }).join('');
}

export function drawTargetMarks(ctx: CanvasRenderingContext2D, marks: readonly TargetMark[]): void {
  for (const mark of marks) {
    ctx.save();
    ctx.strokeStyle = TARGET_COLOUR;
    if (mark.marked) {
      ctx.lineWidth = 3;
      ctx.stroke(new Path2D(reticlePath(mark)));
    } else if (mark.next) {
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(mark.at.x, mark.at.y, mark.radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    const { x, y, width, height, left } = mark.bar;
    ctx.globalAlpha = mark.marked ? 1 : 0.6;
    ctx.fillStyle = HULL_BACK;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = HULL_COLOUR;
    ctx.fillRect(x, y, width * left, height);
    ctx.restore();
  }
}
