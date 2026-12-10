/** Aim levels (spec 9.2): current, lead, intercept, interceptBiased. */
import type { AimLevel } from '../config/schemas.ts';
import { DEG } from '../core/math.ts';
import { cross, type Vec2 } from '../core/vec2.ts';

const LEAD_TIME = 0.25;
const BIAS = 15 * DEG;

/** Smallest positive time t where a shot at `speed` meets the target, or null. */
export function interceptTime(from: Vec2, target: Vec2, targetVel: Vec2, speed: number): number | null {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  const a = targetVel.x ** 2 + targetVel.y ** 2 - speed ** 2;
  const b = 2 * (dx * targetVel.x + dy * targetVel.y);
  const c = dx * dx + dy * dy;
  if (Math.abs(a) < 1e-9) {
    if (Math.abs(b) < 1e-9) return null;
    const t = -c / b;
    return t > 0 ? t : null;
  }
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t1 = (-b - root) / (2 * a);
  const t2 = (-b + root) / (2 * a);
  const candidates = [t1, t2].filter((t) => t > 0);
  return candidates.length === 0 ? null : Math.min(...candidates);
}

export function aimAngle(level: AimLevel, from: Vec2, target: Vec2, targetVel: Vec2, speed: number): number {
  const angleTo = (p: Vec2): number => Math.atan2(p.y - from.y, p.x - from.x);
  const led = (t: number): Vec2 => ({ x: target.x + targetVel.x * t, y: target.y + targetVel.y * t });
  switch (level) {
    case 'current':
      return angleTo(target);
    case 'lead':
      return angleTo(led(LEAD_TIME));
    case 'intercept': {
      const t = interceptTime(from, target, targetVel, speed);
      return angleTo(led(t ?? LEAD_TIME));
    }
    case 'interceptBiased': {
      const t = interceptTime(from, target, targetVel, speed);
      const base = angleTo(led(t ?? LEAD_TIME));
      const toTarget = { x: target.x - from.x, y: target.y - from.y };
      const side = Math.sign(cross(toTarget, targetVel));
      return base + side * BIAS;
    }
  }
}
