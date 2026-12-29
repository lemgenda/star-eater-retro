/**
 * What every unit costs the Admiral of LemNet, and the budget of a round
 * (docs/implementation-plan.md, section 10). A ship costs its threat in
 * Survival. Bosses have prices of their own on the same scale, because their
 * threat in Survival is not measured the same way for big and mini ones. Pure.
 */
import { enemyDef, type GameConfig } from '../config/game-config.ts';
import type { BossAttackId, BossId, EnemyTypeId } from '../config/schemas.ts';
import { enemyThreat } from '../endless/threat.ts';

export interface PricedShip {
  readonly type: EnemyTypeId;
  readonly price: number;
}

/** A boss; `skill` makes it a mini boss with that one attack. */
export interface PricedBoss {
  readonly boss: BossId;
  readonly skill: BossAttackId | null;
  readonly price: number;
}

/** What the Admiral bought for a round. */
export interface Fleet {
  readonly ships: readonly EnemyTypeId[];
  readonly bosses: readonly Pick<PricedBoss, 'boss' | 'skill'>[];
}

export const shipPrices = (config: GameConfig): PricedShip[] =>
  config.enemiesByIndex.map((def) => ({ type: def.id, price: enemyThreat(config, def).total }));

export const bossPrices = (config: GameConfig): PricedBoss[] => [
  ...config.bossOrder.map(({ id }) => ({ boss: id, skill: null, price: config.lemnet.bossPrices[id].whole })),
  ...config.bossOrder.flatMap(({ id }) => config.miniBosses.skills[id].map((skill) => ({ boss: id, skill, price: config.lemnet.bossPrices[id].skills[skill] ?? Infinity }))),
];

/** What the Admiral may spend in `round`, which counts from 1. */
export function roundBudget(config: GameConfig, round: number): number {
  const { unit, start, perRound, most } = config.lemnet.budget;
  const price = enemyThreat(config, enemyDef(config, unit)).total;
  return Math.min(most, price * (start + perRound * (round - 1)));
}

/** Sums of prices differ in the last digits by the order of adding. */
const ROUNDING = 1e-9;

export const affordable = (price: number, budget: number): boolean => price <= budget + ROUNDING;

export function fleetPrice(config: GameConfig, fleet: Fleet): number {
  const bosses = bossPrices(config);
  const forBoss = (wanted: Fleet['bosses'][number]): number => {
    const found = bosses.find(({ boss, skill }) => boss === wanted.boss && skill === wanted.skill);
    if (found === undefined) throw new RangeError(`${wanted.boss} has no mini boss with ${String(wanted.skill)}`);
    return found.price;
  };
  return fleet.ships.reduce((sum, type) => sum + enemyThreat(config, enemyDef(config, type)).total, 0) + fleet.bosses.reduce((sum, boss) => sum + forBoss(boss), 0);
}

/** Whether the rules allow this fleet in `round`: paid for, not empty, and one big boss or a few mini bosses, never both. */
export function allowedFleet(config: GameConfig, round: number, fleet: Fleet): boolean {
  const { bosses, ships } = fleet;
  const big = bosses.filter(({ skill }) => skill === null).length;
  const oneKind = big === 0 ? bosses.length <= config.lemnet.flagship.mostMinis : bosses.length === 1;
  return ships.length + bosses.length > 0 && oneKind && affordable(fleetPrice(config, fleet), roundBudget(config, round));
}
