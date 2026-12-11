/**
 * Generated 8-bit avatars (decision 7: no uploads). A 32-bit seed picks a
 * mirrored 8x8 pixel creature and two colours, so the same seed draws the
 * same avatar everywhere and nothing needs storing or moderating.
 */
import { Rng } from '../core/rng.ts';

export const AVATAR_SIZE = 8;

/** Bright foreground colours from the game's arcade palette. */
const INKS = ['#ffd700', '#7fffd4', '#ff8fa3', '#9ad0ff', '#c5ff7a', '#ffb36b', '#e0a8ff', '#f5f5f5'] as const;
/** Dark backgrounds, so every ink stays clearly visible. */
const BACKS = ['#10132a', '#1b1035', '#0d2230', '#2a1020', '#13261a'] as const;

export interface Avatar {
  /** Row-major cells; true is a lit pixel. */
  readonly cells: readonly (readonly boolean[])[];
  readonly ink: string;
  readonly back: string;
}

export function avatarOf(seed: number): Avatar {
  const rng = new Rng(seed);
  const ink = rng.pick(INKS);
  const back = rng.pick(BACKS);
  const half = AVATAR_SIZE / 2;
  const cells = Array.from({ length: AVATAR_SIZE }, (_, row) => {
    // Keep a one-pixel margin at the top and bottom so creatures float.
    const left = Array.from({ length: half }, (_, col) =>
      row > 0 && row < AVATAR_SIZE - 1 && col > 0 && rng.chance(col === half - 1 ? 0.7 : 0.5),
    );
    return [...left, ...left.toReversed()];
  });
  return { cells, ink, back };
}
