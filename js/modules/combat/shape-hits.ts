/** Whether a round body touches the shape of a danger zone. */
import type { HazardShape } from '../world/types.ts';

export function shapeHits(shape: HazardShape, x: number, y: number, r: number): boolean {
  switch (shape.type) {
    case 'circle':
      return Math.hypot(x - shape.x, y - shape.y) <= shape.r + r;
    case 'rect': {
      const cx = Math.max(shape.x, Math.min(x, shape.x + shape.w));
      const cy = Math.max(shape.y, Math.min(y, shape.y + shape.h));
      return Math.hypot(x - cx, y - cy) <= r;
    }
    case 'band': {
      const inBand = Math.abs(y - shape.y) <= shape.h / 2 + r;
      const inGap = x - r >= shape.gapX && x + r <= shape.gapX + shape.gapW;
      return inBand && !inGap;
    }
  }
}
