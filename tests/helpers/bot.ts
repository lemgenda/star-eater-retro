/** Scripted test bot (fairness invariant F11): collects stars, dodges threats. */
import { distPointSegment, distance, type Vec2 } from '../../js/modules/core/vec2.ts';
import { beamEnd, isBeamLive, isHazardLive } from '../../js/modules/combat/spawn.ts';
import { shapeHits } from '../../js/modules/combat/collision-system.ts';
import type { InputSnapshot, World } from '../../js/modules/world/types.ts';

const DIRECTIONS = 16;
const LOOKAHEAD = 0.25;

function danger(world: World, at: Vec2): number {
  let risk = 0;
  const r = world.config.rules.player.hurtRadius + 14;
  for (const e of world.enemies) {
    if (e.dead) continue;
    const d = distance(at, e.pos) - e.def.size / 2;
    if (d < 90) risk += (90 - d) * (e.attack.phase === 'active' ? 3 : 1);
  }
  for (const p of world.projectiles) {
    const future = { x: p.pos.x + p.vel.x * LOOKAHEAD, y: p.pos.y + p.vel.y * LOOKAHEAD };
    const d = Math.min(distance(at, p.pos), distance(at, future)) - p.radius;
    if (d < 50) risk += (50 - d) * 4;
  }
  for (const b of world.beams) {
    if (b.dead) continue;
    const d = distPointSegment(at, b.origin, beamEnd(b)) - b.hitWidth;
    if (d < 40) risk += (40 - d) * (isBeamLive(b) ? 8 : 3);
  }
  for (const h of world.hazards) {
    if (h.dead || h.kind === 'blackHole') continue;
    if (shapeHits(h.shape, at.x, at.y, r)) risk += isHazardLive(h) ? 800 : 400;
  }
  for (const boss of world.bosses) {
    if (boss.dead) continue;
    const d = distance(at, boss.pos) - boss.def.size / 2;
    if (d < 80) risk += (80 - d) * 4;
  }
  const { width, height } = world.config.rules.arena;
  const wall = Math.min(at.x, at.y, width - at.x, height - at.y);
  if (wall < 40) risk += (40 - wall) * 2;
  return risk;
}

function goal(world: World): Vec2 | null {
  let best: Vec2 | null = null;
  let bestD = Infinity;
  for (const c of world.collectables) {
    if (c.dead || c.fadeIn > 0) continue;
    const d = distance(c.pos, world.player.pos);
    if (d < bestD) {
      bestD = d;
      best = c.pos;
    }
  }
  return best;
}

/** An enemy within StarBlaster range and close to the ship's nose. */
function enemyAhead(world: World): boolean {
  const p = world.player;
  if (!world.run.arsenal.blaster) return false;
  const range = world.config.arsenal.starBlaster.stats.range.start;
  return world.enemies.some((e) => {
    if (e.dead || e.spawning > 0 || distance(e.pos, p.pos) > range) return false;
    const off = Math.atan2(e.pos.y - p.pos.y, e.pos.x - p.pos.x) - p.facing;
    return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.35;
  });
}

export function botInput(world: World): InputSnapshot {
  const p = world.player;
  const target = goal(world);
  const step = world.config.rules.player.maxSpeed * LOOKAHEAD;
  let best = { x: 0, y: 0 };
  let bestScore = danger(world, p.pos) * 1.2 + (target === null ? 0 : distance(p.pos, target) * 0.5);
  for (let i = 0; i < DIRECTIONS; i++) {
    const a = (i / DIRECTIONS) * Math.PI * 2;
    const dir = { x: Math.cos(a), y: Math.sin(a) };
    const at = { x: p.pos.x + dir.x * step, y: p.pos.y + dir.y * step };
    const score = danger(world, at) + (target === null ? 0 : distance(at, target) * 0.5);
    if (score < bestScore) {
      bestScore = score;
      best = dir;
    }
  }
  const threatened = danger(world, p.pos) > 200;
  return { moveX: best.x, moveY: best.y, shieldPressed: threatened, ionPressed: threatened, fireHeld: enemyAhead(world), beamHeld: false };
}
