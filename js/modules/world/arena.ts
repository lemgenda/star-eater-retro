/** Arena bounds, clamping and safe spawn point selection (spec Section 4). */
import type { GameRules } from '../config/schemas.ts';
import type { Rng } from '../core/rng.ts';
import { distance, type Vec2 } from '../core/vec2.ts';

export interface Keepout {
  readonly pos: Vec2;
  readonly radius: number;
}

export function clampToArena(rules: GameRules, pos: Vec2, radius: number): { pos: Vec2; hitX: boolean; hitY: boolean } {
  const m = rules.arena.wallMargin + radius;
  const x = Math.max(m, Math.min(rules.arena.width - m, pos.x));
  const y = Math.max(m, Math.min(rules.arena.height - m, pos.y));
  return { pos: { x, y }, hitX: x !== pos.x, hitY: y !== pos.y };
}

export const insideArena = (rules: GameRules, pos: Vec2, pad = 0): boolean =>
  pos.x >= -pad && pos.y >= -pad && pos.x <= rules.arena.width + pad && pos.y <= rules.arena.height + pad;

/** Distance from `pos` to the nearest wall. */
export const wallDistance = (rules: GameRules, pos: Vec2): number =>
  Math.min(pos.x, pos.y, rules.arena.width - pos.x, rules.arena.height - pos.y);

const MAX_TRIES = 64;

/**
 * Seeded point at least `spawnWallMargin` from every wall and outside every
 * keep-out circle. Falls back to the candidate farthest from the keep-outs.
 */
export function safePoint(rules: GameRules, rng: Rng, keepouts: readonly Keepout[]): Vec2 {
  const m = rules.arena.spawnWallMargin;
  let best: Vec2 = { x: rules.arena.width / 2, y: rules.arena.height / 2 };
  let bestScore = -Infinity;
  for (let i = 0; i < MAX_TRIES; i++) {
    const p = {
      x: rng.range(m, rules.arena.width - m),
      y: rng.range(m, rules.arena.height - m),
    };
    let score = Infinity;
    for (const k of keepouts) score = Math.min(score, distance(p, k.pos) - k.radius);
    if (score >= 0) return p;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}
