/** The state of a LemNet run, and the two decisions of its Admiral: what to buy and what to order. */
import type { StrategyId } from '../config/lemnet-schema.ts';
import type { BossAttackId, EnemyTypeId } from '../config/schemas.ts';
import type { BossOrder, UnitOrder, World } from '../world/types.ts';
import { newWatch, type PlayerWatch } from './player-watch.ts';
import type { Fleet } from './prices.ts';
import type { StrategyRecord } from './rule-buyer.ts';
import type { TacticId } from './tactics.ts';

export interface Purchase {
  readonly strategy: StrategyId;
  readonly fleet: Fleet;
}

/** Orders by the id of the ship or boss; one without an order acts as it always does. */
export interface Orders {
  readonly ships: ReadonlyMap<number, UnitOrder>;
  readonly bosses: ReadonlyMap<number, BossOrder>;
  readonly callReserve: boolean;
}

/** Fixed rules or a trained model may take each of the two decisions. */
export interface Admiral {
  /** A trained model, or the fixed rules. */
  readonly trained: boolean;
  /** Once a round. */
  readonly buy: (world: World, state: LemnetState, round: number) => Purchase;
  /** Several times a second in the fight. */
  readonly command: (world: World, state: LemnetState) => Orders;
}

export interface LemnetState {
  round: number;
  strategy: StrategyId | null;
  /** What it bought for this round. */
  fleet: Fleet;
  /** Seconds this round was fought. */
  time: number;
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
  readonly admiral: Admiral;
}

export const newLemnet = (admiral: Admiral): LemnetState => ({
  round: 0,
  strategy: null,
  fleet: { ships: [], bosses: [] },
  time: 0,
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
  admiral,
});
