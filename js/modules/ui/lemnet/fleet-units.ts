/** The fleet of a round of LemNet as units to show: how many the Admiral bought of each and how many are left. */
import { bossDef, enemyDef } from '../../config/game-config.ts';
import type { LemnetState } from '../../lemnet/lemnet-state.ts';
import type { World } from '../../world/types.ts';
import { enemyName } from '../enemy-name.ts';
import { t } from '../i18n.ts';

export interface FleetUnit {
  readonly name: string;
  readonly sprite: string;
  readonly color: string;
  readonly total: number;
  readonly left: number;
}

const count = <T>(items: readonly T[], item: T): number => items.filter((other) => other === item).length;

/** Bosses first, then the ships in the order of their types. */
export function fleetUnits(world: World, { fleet, reserve }: LemnetState): FleetUnit[] {
  const { config } = world;
  // What a boss calls during the fight was not bought.
  const flying = world.enemies.filter((enemy) => !enemy.dead && !enemy.summoned).map((enemy) => enemy.def.id);
  const ships = [...flying, ...world.director.queue.map(({ type }) => type), ...reserve];
  const bosses = fleet.bosses.map(({ boss, skill }): FleetUnit => {
    const def = bossDef(config, boss);
    const name = t(`boss.${boss}`);
    const alive = world.bosses.some((b) => b.def.id === boss && b.skill === skill && !b.defeated);
    return { name: skill === null ? name : t('boss.mini', { boss: name }), sprite: def.sprite, color: def.color, total: 1, left: alive ? 1 : 0 };
  });
  const types = config.enemiesByIndex.map((def) => def.id).filter((id) => fleet.ships.includes(id));
  return [...bosses, ...types.map((id): FleetUnit => {
    const def = enemyDef(config, id);
    return { name: enemyName(id), sprite: def.sprite, color: def.color, total: count(fleet.ships, id), left: count(ships, id) };
  })];
}

export const unitsLeft = (units: readonly FleetUnit[]): number => units.reduce((sum, unit) => sum + unit.left, 0);
export const unitsBought = (units: readonly FleetUnit[]): number => units.reduce((sum, unit) => sum + unit.total, 0);
