/** One object of Modern as the page shows it, in arena units. */
import type { Vec2 } from '../core/vec2.ts';

export interface ObjectView {
  /** Names the object for its whole life. */
  readonly key: string;
  readonly sprite: string;
  /** Null keeps the colours of the picture. */
  readonly color: string | null;
  readonly at: Vec2;
  readonly size: number;
  readonly angle: number;
  /** The point of the picture that lies on `at` and turns, as shares of its size; the middle when absent. */
  readonly pivot?: Vec2;
  readonly scale?: number;
  readonly opacity?: number;
  readonly pips?: number;
  readonly twinkle?: number;
  /** Eyes lie over the objects, fire over both. */
  readonly depth?: 'eye' | 'fire';
}
