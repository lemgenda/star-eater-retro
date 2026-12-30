/**
 * The buyer of an Admiral that follows fixed rules: it picks a strategy,
 * sooner one that did well in this run, and then the ships for it. A trained
 * model takes both decisions instead. Seeded.
 */
import { enemyDef, type GameConfig } from '../config/game-config.ts';
import { STRATEGY_IDS, type StrategyId, type StrategyRules } from '../config/lemnet-schema.ts';
import type { EnemyTypeId } from '../config/schemas.ts';
import type { Rng, WeightedEntry } from '../core/rng.ts';
import { affordable, bossPrices, roundBudget, shipPrices, type Fleet, type PricedBoss, type PricedShip } from './prices.ts';

/** How well each strategy did so far, from 0 to 1; none before it was tried. */
export type StrategyRecord = Readonly<Partial<Record<StrategyId, number>>>;

const kindOf = (config: GameConfig, type: EnemyTypeId): keyof StrategyRules['kinds'] => enemyDef(config, type).attack.kind;

const cheapest = (units: readonly { readonly price: number }[]): number => Math.min(...units.map(({ price }) => price));

/** The least a strategy costs: a ship of each kind it needs, or its boss with one ship. */
function leastPrice(config: GameConfig, rules: StrategyRules): number {
  const ships = shipPrices(config);
  const needed = rules.needs.reduce((sum, kind) => sum + cheapest(ships.filter(({ type }) => kindOf(config, type) === kind)), 0);
  const escort = needed === 0 ? cheapest(ships.filter(({ type }) => rules.kinds[kindOf(config, type)] > 0)) : needed;
  return escort + (rules.boss ? cheapest(bossPrices(config)) : 0);
}

/** Every strategy that the budget of the round can carry out. */
export const possibleStrategies = (config: GameConfig, round: number): StrategyId[] =>
  STRATEGY_IDS.filter((id) => affordable(leastPrice(config, config.lemnet.strategies[id]), roundBudget(config, round)));

/** Never the same strategy twice in a row while there is another. */
export function chooseStrategy(config: GameConfig, rng: Rng, round: number, record: StrategyRecord, last: StrategyId | null): StrategyId {
  const possible = possibleStrategies(config, round);
  const others = possible.filter((id) => id !== last);
  const pool = others.length > 0 ? others : possible;
  // One that was not tried yet counts as half a success, so it gets its turn.
  return rng.weighted(pool.map((id) => ({ value: id, weight: 1 + config.lemnet.choice.successWeight * (record[id] ?? 0.5) })));
}

/** One big boss or mini bosses for up to `budget`: the dearest that still fits, among the best few. */
function buyBosses(config: GameConfig, rng: Rng, budget: number): PricedBoss[] {
  const prices = bossPrices(config);
  const best = (units: readonly PricedBoss[], left: number): PricedBoss[] =>
    units.filter(({ price }) => affordable(price, left)).sort((a, b) => b.price - a.price).slice(0, config.difficulty.bosses.choices);
  const big = best(prices.filter(({ skill }) => skill === null), budget);
  const minis: PricedBoss[] = [];
  let left = budget;
  while (minis.length < config.lemnet.flagship.mostMinis) {
    const fits = best(prices.filter(({ boss, skill }) => skill !== null && !minis.some((m) => m.boss === boss && m.skill === skill)), left);
    if (fits.length === 0) break;
    const mini = rng.pick(fits);
    minis.push(mini);
    left -= mini.price;
  }
  if (big.length === 0) return minis;
  return minis.length === 0 || rng.chance(0.5) ? [rng.pick(big)] : minis;
}

/** Ships for `budget`: as many as the strategy wants, each near the price that is left for it. */
function buyShips(config: GameConfig, rng: Rng, rules: StrategyRules, round: number, budget: number): EnemyTypeId[] {
  const all = shipPrices(config).filter(({ type }) => rules.kinds[kindOf(config, type)] > 0);
  const wanted = Math.min(rules.ships.most, Math.round(rules.ships.start + rules.ships.perRound * (round - 1)));
  const least = cheapest(all);
  const bought: EnemyTypeId[] = [];
  let left = budget;
  while (bought.length < rules.ships.most && affordable(least, left)) {
    // What the strategy cannot do without comes first, and its price is kept until then.
    const missing = rules.needs.filter((kind) => !bought.some((type) => kindOf(config, type) === kind));
    const [need] = missing;
    const kept = missing.slice(1).reduce((sum, kind) => sum + cheapest(all.filter(({ type }) => kindOf(config, type) === kind)), 0);
    const share = left / Math.max(1, wanted - bought.length);
    const entries = all
      .filter(({ type, price }) => affordable(price, left - kept) && (need === undefined || kindOf(config, type) === need))
      .map((ship): WeightedEntry<PricedShip> => ({ value: ship, weight: rules.kinds[kindOf(config, ship.type)] / (0.1 + Math.abs(ship.price - share)) ** 2 }));
    if (entries.length === 0) break;
    const ship = rng.weighted(entries);
    bought.push(ship.type);
    left -= ship.price;
  }
  return bought;
}

export function buyFleet(config: GameConfig, rng: Rng, round: number, strategy: StrategyId): Fleet {
  const rules = config.lemnet.strategies[strategy];
  const budget = roundBudget(config, round);
  if (!rules.boss) return { ships: buyShips(config, rng, rules, round, budget), bosses: [] };
  const forEscort = leastPrice(config, { ...rules, boss: false });
  const forBoss = Math.max(cheapest(bossPrices(config)), Math.min(budget - forEscort, budget * config.lemnet.flagship.bossShare));
  const bosses = buyBosses(config, rng, forBoss);
  const left = budget - bosses.reduce((sum, { price }) => sum + price, 0);
  return { ships: buyShips(config, rng, rules, round, left), bosses: bosses.map(({ boss, skill }) => ({ boss, skill })) };
}
