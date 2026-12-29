/** Mini bosses pass around each other, so the marked one is always in sight. */
import { clampToArena } from '../world/arena.ts';
import type { BossState, World } from '../world/types.ts';

/** The one without a running skill makes way, up or down, wherever it already is. */
function makeWay(world: World, mover: BossState, other: BossState, dt: number): void {
  const { distance, speed } = world.config.miniBosses.spacing;
  const dx = mover.pos.x - other.pos.x;
  const dy = mover.pos.y - other.pos.y;
  const gap = mover.def.size * distance;
  if (Math.hypot(dx, dy) >= gap) return;
  const half = mover.def.size / 2;
  const needed = Math.sqrt(gap * gap - dx * dx);
  const up = dy < 0 && other.pos.y - needed >= half;
  const step = Math.min(speed * dt, needed - (up ? -dy : dy));
  const y = mover.pos.y + (up ? -step : step);
  mover.pos = clampToArena(world.config.rules, { x: mover.pos.x, y }, half).pos;
}

export function spaceMiniBosses(world: World, dt: number): void {
  const minis = world.bosses.filter((boss) => boss.skill !== null && !boss.dead);
  minis.forEach((a, i) => {
    for (const b of minis.slice(i + 1)) {
      if (b.running === null) makeWay(world, b, a, dt);
      else makeWay(world, a, b, dt);
    }
  });
}
