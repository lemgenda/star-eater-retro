/**
 * Sends the reinforcements of a Survival level (docs/implementation-plan.md,
 * section 5.2, B3). They are extra ships: a destroyed one does not return.
 */
import { queueReinforcements } from '../enemies/director.ts';
import { enemyDef } from '../config/game-config.ts';
import type { EnemyDef } from '../config/schemas.ts';
import type { System, World } from '../world/types.ts';
import { defsOf } from './adaptive-level.ts';
import { followsPlayer } from './follows-player.ts';
import { reinforcementThreat } from './reinforcements.ts';
import { enemyThreat } from './threat.ts';
import { groupThreat } from './threat-budget.ts';

/** Ships drawn from the kinds of the level until they have the threat asked for. */
function drawShips(world: World, threat: number): EnemyDef[] {
  const ships: EnemyDef[] = [];
  const kinds = world.run.plan.population;
  let sum = 0;
  while (sum < threat) {
    const ship = enemyDef(world.config, world.rng.pick(kinds).type);
    ships.push(ship);
    sum += enemyThreat(world.config, ship).total;
  }
  return ships;
}

export const reinforcementSystem: System = {
  id: 'reinforcements',
  update(world) {
    const { run, player, config } = world;
    const { mission, population } = run.plan;
    if (!followsPlayer(world) || world.flow.phase !== 'active' || mission === null || population.length === 0 || run.recharge > 0) return;
    const enemies = mission.id === 'waves' ? mission.goal * mission.size : mission.goal;
    const group = defsOf(config, population);
    const field = groupThreat(config, group);
    const budget = (field / group.length) * enemies;
    const hull = player.health === null ? 0 : player.health.hull / player.health.hullMax;
    const threat = reinforcementThreat(config, world.rng, {
      mission: mission.id, field, budget, left: budget * (1 - run.progress / mission.goal), elapsed: run.sectorTime, hull, sent: run.reinforcements,
    });
    if (threat <= 0) return;
    const ships = drawShips(world, threat);
    run.reinforcements += 1;
    queueReinforcements(world, ships.map((s) => s.id));
    world.events.enqueue('reinforcements:called', { count: ships.length });
  },
};
