/**
 * One training episode of the Admiral of LemNet on the real game: the rounds
 * of one run. Whoever has to decide next is named in `turn`: the buyer (one
 * choice at a time), the commander (four times a second) or, with a trained
 * opponent, the pilot of the player (every step). The fixed rules take the
 * part of the buyer or the commander where the options say so.
 */
import { agentActionToSnapshot, type AgentAction } from '../js/ai-agent-bridge.ts';
import { choose, newBasket, ordersOf, purchaseOf, viewForBuyer, viewForCommander, type Basket, type BuyerView, type CommanderView, type UnitChoice } from '../js/modules/ai/admiral-view.ts';
import { extractWorldObservation, type AgentObservation } from '../js/modules/ai/world-view.ts';
import type { GameConfig } from '../js/modules/config/game-config.ts';
import { STEP } from '../js/modules/core/game-loop.ts';
import { Rng } from '../js/modules/core/rng.ts';
import { newLemnet, type Admiral, type LemnetState, type Orders, type Purchase } from '../js/modules/lemnet/lemnet-state.ts';
import { fleetPrice, roundBudget } from '../js/modules/lemnet/prices.ts';
import { RULE_ADMIRAL } from '../js/modules/lemnet/rule-admiral.ts';
import { onLevelWon } from '../js/modules/progression/level-end.ts';
import { startRun, stepWorld } from '../js/modules/simulation/simulation.ts';
import { inPlay } from '../js/modules/world/in-play.ts';
import type { InputSnapshot, World } from '../js/modules/world/types.ts';
import { botInput } from './bot-pilot.ts';

type Side = 'model' | 'rules';

export interface AdmiralOptions {
  readonly seed: number;
  readonly buyer?: Side | undefined;
  readonly commander?: Side | undefined;
  /** Who flies the player: the test pilot of the game, or the model that sends its actions. */
  readonly opponent?: 'bot' | 'model' | undefined;
  /** The first round, drawn by the seed when left out, and how many the episode has at most. */
  readonly round?: number | undefined;
  readonly rounds?: number | undefined;
  /** Every part and weapon of the player at this level, 0 to 10; the seed draws one when left out. */
  readonly ship?: number | undefined;
  /** Who takes the parts given to the rules: the fixed rules, or another Admiral to be measured. */
  readonly rules?: Admiral | undefined;
}

/** What the sides are paid: the buyer when a round ends, the commander at every order. */
const REWARDS = {
  /** For the whole shield and hull of the player. */
  damage: 4,
  /** For the end of the player. */
  won: 5,
  /** For the whole fleet of the round lost. */
  lost: -1,
  /** What the buyer gets more for the same success when it spent nothing. */
  thrift: 0.25,
} as const;
const ROUNDS = 10;
/** The test pilot reacts this many steps late; the seed draws how many. */
const REACTION = [8, 24] as const;
const STRONGEST_START = 6;
const LATEST_START = 40;
/** Steps after which a fight nobody ends is broken off. */
const LONGEST_ROUND = 60 * 180;

/** One round that is over, for measuring: every side is measured over the same rounds. */
interface RoundReport {
  readonly round: number;
  readonly strategy: string | null;
  /** The share of its whole shield and hull the player lost in this round. */
  readonly damage: number;
  readonly budget: number;
  readonly spent: number;
  readonly won: boolean;
}

type Turn = 'buyer' | 'commander' | 'player' | 'over';

interface AdmiralResult {
  readonly turn: Turn;
  readonly buyer: BuyerView | null;
  readonly commander: CommanderView | null;
  readonly player: AgentObservation | null;
  readonly rewards: { readonly buyer: number; readonly commander: number };
  readonly terminated: boolean;
  readonly truncated: boolean;
  readonly info: { readonly round: number; readonly strategy: string | null; readonly damage: number; readonly budget: number; readonly spent: number; readonly playerHull: number; readonly playerLost: boolean; readonly rounds: readonly RoundReport[] };
}

interface AdmiralAction {
  readonly choice?: number | undefined;
  readonly units?: readonly UnitChoice[] | undefined;
  readonly reserve?: number | undefined;
  readonly player?: AgentAction | undefined;
}

export class AdmiralRun {
  readonly #config: GameConfig;
  readonly #options: Required<{ [K in keyof AdmiralOptions]: NonNullable<AdmiralOptions[K]> }>;
  readonly #state: LemnetState;
  readonly #late: InputSnapshot[] = [];
  readonly #delay: number;
  readonly #start: number;
  /** The ship of the player before there is a run. */
  readonly #firstPool: World['player']['health'];
  #world: World | null = null;
  #turn: Turn = 'buyer';
  #basket: Basket;
  #purchase: Purchase | null = null;
  #orders: Orders | null = null;
  #input: InputSnapshot | null = null;
  #ticks = 0;
  #playerLost = false;
  #truncated = false;
  #rewards = { buyer: 0, commander: 0 };
  /** What the round looked like at the last order. */
  #before = { damage: 0, value: 0 };
  #spent = 0;
  readonly #rounds: RoundReport[] = [];

  constructor(config: GameConfig, options: AdmiralOptions) {
    const lots = new Rng(options.seed);
    this.#config = config;
    this.#delay = lots.int(...REACTION);
    this.#options = { seed: options.seed, buyer: options.buyer ?? 'model', commander: options.commander ?? 'model', opponent: options.opponent ?? 'bot', round: options.round ?? lots.int(1, LATEST_START), rounds: options.rounds ?? ROUNDS, ship: options.ship ?? lots.int(0, STRONGEST_START), rules: options.rules ?? RULE_ADMIRAL };
    this.#start = config.progression.endless.startLevel - 1;
    const admiral: Admiral = {
      trained: true,
      buy: (world, state, round) => this.#bought(world, state, round),
      command: (world, state) => this.#commanded(world, state),
    };
    this.#state = newLemnet(admiral);
    this.#firstPool = this.#newWorld(newLemnet(RULE_ADMIRAL)).player.health;
    this.#basket = newBasket(config, this.#options.round);
    this.#go();
  }

  observe(): AdmiralResult {
    const world = this.#world;
    const state = this.#state;
    const round = this.#nextRound();
    const pool = world?.player.health ?? null;
    return {
      turn: this.#turn,
      buyer: this.#turn === 'buyer' ? viewForBuyer(this.#config, state, round, this.#basket, this.#strength()) : null,
      commander: this.#turn === 'commander' && world !== null ? viewForCommander(world, state) : null,
      player: this.#turn === 'player' && world !== null ? extractWorldObservation(world) : null,
      rewards: this.#rewards,
      terminated: this.#playerLost,
      truncated: this.#truncated,
      info: { round: state.round, strategy: state.strategy, damage: state.damage, budget: roundBudget(this.#config, Math.max(1, state.round)), spent: this.#spent, playerHull: pool === null ? 1 : pool.hull / pool.hullMax, playerLost: this.#playerLost, rounds: [...this.#rounds] },
    };
  }

  step(action: AdmiralAction): AdmiralResult {
    this.#rewards = { buyer: 0, commander: 0 };
    const world = this.#world;
    switch (this.#turn) {
      case 'buyer':
        if (choose(this.#config, this.#basket, action.choice ?? -1)) this.#purchase = purchaseOf(this.#basket);
        break;
      case 'commander':
        if (world !== null) this.#orders = ordersOf(world, action.units ?? [], (action.reserve ?? 0) !== 0);
        break;
      case 'player':
        if (action.player === undefined) throw new RangeError('It is the turn of the player: its action is missing');
        this.#input = agentActionToSnapshot(action.player);
        break;
      case 'over':
        return this.observe();
    }
    this.#go();
    return this.observe();
  }

  /** The round the buyer buys for: the first one, or the one after the fight that is over. */
  #nextRound(): number {
    return this.#world === null ? this.#options.round : this.#state.round + 1;
  }

  #strength(): readonly [number, number] {
    const { hull, shield } = this.#config.endless;
    const pool = this.#world?.player.health ?? this.#firstPool;
    return pool === null ? [0, 0] : [pool.shieldMax / shield.max, pool.hullMax / hull.max];
  }

  /** Lets the game run until somebody has to decide. */
  #go(): void {
    while (!this.#over()) {
      const world = this.#world;
      const turn = this.#whoDecides(world);
      if (turn !== null) {
        this.#turn = turn;
        return;
      }
      if (world === null) this.#begin();
      else this.#tick(world);
    }
    this.#turn = 'over';
  }

  #whoDecides(world: World | null): Turn | null {
    if (this.#needsPurchase(world)) return 'buyer';
    if (world === null || !inPlay(world)) return null;
    if (this.#needsOrders()) return 'commander';
    return this.#options.opponent === 'model' && this.#input === null ? 'player' : null;
  }

  #over(): boolean {
    return this.#playerLost || this.#truncated;
  }

  #needsPurchase(world: World | null): boolean {
    if (this.#options.buyer !== 'model' || this.#purchase !== null) return false;
    // A round with a boss ends in a pause of its own.
    return world === null || world.flow.phase === 'clear' || world.flow.phase === 'bossDefeat';
  }

  #needsOrders(): boolean {
    return this.#options.commander === 'model' && this.#orders === null && this.#state.nextOrders - STEP <= 0;
  }

  #newWorld(lemnet: LemnetState): World {
    const { seed, round, ship } = this.#options;
    return startRun(this.#config, { seed, mode: 'endless', assist: false, startLevel: this.#start + round, lemnet, ...(ship === 0 ? {} : { testShip: ship }) });
  }

  #begin(): void {
    const { round } = this.#options;
    const world = this.#newWorld(this.#state);
    world.events.on('game:over', () => {
      this.#playerLost = true;
      this.#rewards.commander += REWARDS.won;
      this.#endRound(REWARDS.won);
    });
    onLevelWon(world.events, () => {
      this.#endRound(0);
      if (this.#state.round - round + 1 >= this.#options.rounds) this.#truncated = true;
    });
    this.#world = world;
  }

  #tick(world: World): void {
    const round = this.#state.round;
    stepWorld(world, this.#flown(world), STEP);
    this.#input = null;
    if (this.#state.round !== round) {
      this.#ticks = 0;
      this.#before = { damage: 0, value: this.#value(world) };
      return;
    }
    if (!inPlay(world)) return;
    this.#ticks += 1;
    if (this.#ticks >= LONGEST_ROUND) {
      this.#truncated = true;
      this.#report(false);
    }
    const value = this.#value(world);
    const { damage } = this.#state;
    this.#rewards.commander += REWARDS.damage * (damage - this.#before.damage);
    // Ships that arrive or were called raise the value; only losses count.
    if (value < this.#before.value && this.#spent > 0) this.#rewards.commander += (REWARDS.lost * (this.#before.value - value)) / this.#spent;
    this.#before = { damage, value };
  }

  /** The price of what still flies or waits. */
  #value(world: World): number {
    const waiting = [...world.director.queue.map(({ type }) => type), ...this.#state.reserve];
    const flying = world.enemies.filter((e) => !e.dead).map((e) => e.def.id);
    const bosses = world.bosses.filter((b) => !b.dead).map((b) => ({ boss: b.def.id, skill: b.skill }));
    return fleetPrice(this.#config, { ships: [...waiting, ...flying], bosses });
  }

  #flown(world: World): InputSnapshot {
    if (this.#input !== null) return this.#input;
    const now = botInput(world);
    this.#late.push(now);
    const late = this.#late.length > this.#delay ? this.#late.shift() : now;
    return late ?? now;
  }

  #report(won: boolean): void {
    const { round, strategy, damage } = this.#state;
    this.#rounds.push({ round, strategy, damage, budget: roundBudget(this.#config, round), spent: this.#spent, won });
  }

  #endRound(won: number): void {
    this.#report(won > 0);
    const budget = roundBudget(this.#config, this.#state.round);
    const saved = Math.max(0, 1 - this.#spent / budget);
    this.#rewards.buyer += (REWARDS.damage * this.#state.damage + won) * (1 + REWARDS.thrift * saved);
  }

  #bought(world: World, state: LemnetState, round: number): Purchase {
    const purchase = this.#purchase ?? this.#options.rules.buy(world, state, round);
    this.#spent = fleetPrice(this.#config, purchase.fleet);
    this.#purchase = null;
    this.#orders = null;
    this.#basket = newBasket(this.#config, round + 1);
    return purchase;
  }

  #commanded(world: World, state: LemnetState): Orders {
    if (this.#options.commander !== 'model') return this.#options.rules.command(world, state);
    const orders = this.#orders;
    this.#orders = null;
    if (orders !== null) return orders;
    // The fight began within this step, before the commander could be asked: it
    // is asked at the next one, which writes the row of the track again.
    state.nextOrders = 0;
    state.watch.track.pop();
    return { ships: new Map(), bosses: new Map(), callReserve: false };
  }
}
