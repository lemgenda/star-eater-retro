/**
 * A round of LemNet (docs/implementation-plan.md, section 10): the Admiral
 * buys a fleet, and the round is won when all of it, or its bosses, are
 * beaten. The strength of the units stays the same in every round, so their
 * prices stay true; only the budget grows.
 */
import type { GameConfig } from '../config/game-config.ts';
import type { StrategyId } from '../config/lemnet-schema.ts';
import type { BossAttackId, EnemyTypeId } from '../config/schemas.ts';
import type { Rng } from '../core/rng.ts';
import type { LevelPlan, World } from '../world/types.ts';
import { campaignEnd, tally } from '../progression/level-planner.ts';
import { allowedFleet, roundBudget, type Fleet } from './prices.ts';
import { newWatch, type PlayerWatch } from './player-watch.ts';
import { buyFleet, chooseStrategy, type StrategyRecord } from './rule-buyer.ts';
import type { TacticId } from './tactics.ts';

export interface Purchase {
  readonly strategy: StrategyId;
  readonly fleet: Fleet;
}

/** Decides what the Admiral buys; a trained model may take the place of the rules. */
export type Buyer = (world: World, round: number) => Purchase;

export interface LemnetState {
  round: number;
  strategy: StrategyId | null;
  /** How well each strategy did in this run. */
  record: StrategyRecord;
  /** Ships that wait for the signal of the Admiral. */
  reserve: EnemyTypeId[];
  /** Shield and hull the player lost this round, in whole ships. */
  damage: number;
  /** Shield and hull a moment ago, to see what was lost. */
  health: number;
  /** What the Admiral has learnt about the player, kept from round to round. */
  readonly watch: PlayerWatch;
  /** How the ships fight now, for how long, and what the player had lost before. */
  tactic: TacticId | null;
  clock: number;
  damageBefore: number;
  /** What each tactic took off this player per second, kept from round to round. */
  lessons: Partial<Record<TacticId, number>>;
  /** What each boss attack took off this player, from its start to the start of the next one. */
  bossLessons: Partial<Record<BossAttackId, number>>;
  /** The attack each boss made last, and what the player had lost before it. */
  readonly bossAttacks: Map<number, { readonly attack: BossAttackId; readonly at: number; readonly damage: number }>;
  /** Seconds until the next orders. */
  nextOrders: number;
  /** Who buys, and whether the fixed rules command in the fight. */
  readonly buyer: Buyer;
  readonly rulesCommand: boolean;
}

export const rulesBuy: Buyer = (world, round) => {
  const { lemnet } = world.run;
  const strategy = chooseStrategy(world.config, world.rng, round, lemnet?.record ?? {}, lemnet?.strategy ?? null);
  return { strategy, fleet: buyFleet(world.config, world.rng, round, strategy) };
};

export const newLemnet = (buyer: Buyer = rulesBuy, rulesCommand = true): LemnetState => ({
  round: 0,
  strategy: null,
  record: {},
  reserve: [],
  damage: 0,
  health: 0,
  watch: newWatch(),
  tactic: null,
  clock: 0,
  damageBefore: 0,
  lessons: {},
  bossLessons: {},
  bossAttacks: new Map(),
  nextOrders: 0,
  buyer,
  rulesCommand,
});

/** How well a strategy did: a whole ship taken off the player is a full success. */
function judge(state: LemnetState): void {
  if (state.strategy === null) return;
  const before = state.record[state.strategy];
  const now = Math.min(1, state.damage);
  state.record = { ...state.record, [state.strategy]: before === undefined ? now : (before + now) / 2 };
}

function planOf(config: GameConfig, level: number, { ships, bosses }: Fleet, first: readonly EnemyTypeId[]): LevelPlan {
  const { attackTokens } = config.lemnet;
  const scaling = { speed: 1, cooldown: 1, hpScale: 1, points: 1 };
  const common = { level, population: tally(first), attackTokens, scaling };
  if (bosses.length === 0) return { ...common, kind: 'normal', bosses: [], mission: { id: 'killAll', goal: ships.length } };
  const mission = { id: 'bosses', goal: bosses.length } as const;
  const skills = bosses.flatMap(({ skill }) => (skill === null ? [] : [skill]));
  const ids = bosses.map(({ boss }) => boss);
  return skills.length === 0 ? { ...common, kind: 'endlessBoss', bosses: ids, mission } : { ...common, kind: 'miniBoss', bosses: ids, skills, mission };
}

const shuffled = <T>(rng: Rng, items: readonly T[]): T[] => {
  const left = [...items];
  return items.flatMap(() => left.splice(rng.int(0, left.length - 1), 1));
};

/** The plan of the round at `level`: the Admiral looks back at the last one and buys anew. */
export function planRound(world: World, state: LemnetState, level: number): LevelPlan {
  const { config } = world;
  judge(state);
  const round = level - campaignEnd(config);
  state.bossAttacks.clear();
  const { strategy, fleet } = state.buyer(world, round);
  if (!allowedFleet(config, round, fleet)) throw new RangeError(`The Admiral may not buy this fleet for ${String(roundBudget(config, round))}: ${JSON.stringify(fleet)}`);
  const ships = shuffled(world.rng, fleet.ships);
  const held = Math.floor(ships.length * config.lemnet.strategies[strategy].heldBack);
  const first = ships.slice(held);
  Object.assign(state, { round, strategy, reserve: ships.slice(0, held), damage: 0, health: 0, nextOrders: 0, tactic: null, clock: 0, damageBefore: 0 } satisfies Partial<LemnetState>);
  return planOf(config, level, fleet, first);
}
