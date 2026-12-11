/**
 * Star Power over time (design Section 4.3). Every active second counts
 * toward its mastery in every mode. In Endless Mode the aura burns every
 * enemy and boss inside it at the grown damage per second, instead of the
 * campaign's instant kill on contact.
 */
import { distance } from '../core/vec2.ts';
import { damageBossBy, damageEnemy } from '../combat/damage.ts';
import { recordUse } from '../mastery/mastery-tracker.ts';
import type { System, World } from '../world/types.ts';
import { starPowerBurns, starPowerStats } from './power-stats.ts';

const playing = (world: World): boolean => world.flow.phase === 'active' || world.flow.phase === 'bossFight';

function burn(world: World, dt: number): void {
  const { damagePerSecond, auraRadius } = starPowerStats(world);
  const amount = damagePerSecond * dt;
  const center = world.player.pos;
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.spawning > 0) continue;
    if (distance(enemy.pos, center) <= auraRadius + enemy.def.size * 0.4) damageEnemy(world, enemy, amount, 'starPower');
  }
  for (const boss of world.bosses) {
    if (boss.dead || boss.move.fade > 0) continue;
    if (distance(boss.pos, center) <= auraRadius + boss.def.size * 0.4) damageBossBy(world, boss, amount);
  }
}

export const starPowerAuraSystem: System = {
  id: 'starPowerAura',
  update(world, dt) {
    if (world.player.starPower <= 0 || !playing(world)) return;
    // Burn at the stats earned so far, then count this tick's seconds.
    if (starPowerBurns(world)) burn(world, dt);
    recordUse(world, 'starPowerSeconds', dt);
  },
};
