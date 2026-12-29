/** Whom wingmen fight: the choice of each role (docs/game-design-spec.md, section 13.5). */
import type { WingmanRole } from '../config/wingmen-schema.ts';
import { distance, type Vec2 } from '../core/vec2.ts';
import type { BossState, EnemyState, World } from '../world/types.ts';

export type Target = EnemyState | BossState;

const bosses = (world: World): BossState[] => world.bosses.filter((b) => !b.dead && b.move.fade <= 0 && b.transition <= 0);
export const targets = (world: World): Target[] => [...bosses(world), ...world.enemies.filter((e) => !e.dead && e.spawning <= 0)];

export function nearest<T extends { readonly pos: Vec2 }>(list: readonly T[], to: Vec2): T | null {
  let found: T | null = null;
  for (const one of list) if (found === null || distance(one.pos, to) < distance(found.pos, to)) found = one;
  return found;
}

/** A boss before any ship, then the ship with the most hull left; of equals the nearer one. */
function strongest(world: World, from: Vec2): Target | null {
  const boss = nearest(bosses(world), from);
  if (boss !== null) return boss;
  const ships = targets(world);
  const most = Math.max(...ships.map((one) => one.hp));
  return nearest(ships.filter((one) => one.hp === most), from);
}

const CHOICES: Readonly<Record<WingmanRole, (world: World, from: Vec2) => Target | null>> = {
  berserker: strongest,
  sentinel: (world) => nearest(targets(world), world.player.pos),
  pirate: (world, from) => nearest(targets(world), from),
};

/** The target a wingman at `from` should fire at first. */
export const chosenTarget = (world: World, role: WingmanRole, from: Vec2): Target | null => CHOICES[role](world, from);
