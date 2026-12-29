/** A pickup calls a team of wingmen. */
import type { WingmanRole } from '../config/wingmen-schema.ts';
import type { World } from '../world/types.ts';
import { allocateId } from '../world/world.ts';

/** They come in from the lower edge, one on each side of the player. */
export function callWingmen(world: World, role: WingmanRole): void {
  const { roles, ship } = world.config.wingmen;
  const { count, seconds } = roles[role];
  const pool = world.player.health;
  const shieldMax = Math.max(1, (pool?.shieldMax ?? 0) * ship.healthShare);
  const hullMax = Math.max(1, (pool?.hullMax ?? 0) * ship.healthShare);
  for (let i = 0; i < count; i++) {
    const pos = { x: world.player.pos.x + (i % 2 === 0 ? 90 : -90), y: world.config.rules.arena.height };
    world.wingmen.push({
      id: allocateId(world),
      role,
      pos,
      prev: { ...pos },
      vel: { x: 0, y: -ship.speed },
      facing: -Math.PI / 2,
      left: seconds,
      leaving: 0,
      health: { shield: shieldMax, shieldMax, shieldRegen: 0, hull: hullMax, hullMax, contactGrace: 0 },
      energy: 1,
      overheated: 0,
      shotCooldown: 0,
      ionCooldown: 0,
      retreating: false,
      controls: null,
      tally: { damage: 0, chosenDamage: 0, kills: 0, blocked: 0, collected: 0, lost: 0 },
      laser: null,
      dead: false,
    });
  }
  world.events.enqueue('wingmen:arrived', { role, count, seconds });
}
