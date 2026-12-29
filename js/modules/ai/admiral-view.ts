/**
 * What a trained Admiral of LemNet sees and says. It takes two decisions: the
 * buyer picks a strategy and then one unit after another, the commander orders
 * every unit in the fight. The game and the training look through this module.
 */
import { enemyDef, type GameConfig } from '../config/game-config.ts';
import { STRATEGY_IDS, type StrategyId } from '../config/lemnet-schema.ts';
import type { BossAttackId, EnemyTypeId } from '../config/schemas.ts';
import { stillHelps } from '../collectables/spawn-rules.ts';
import { distance, type Vec2 } from '../core/vec2.ts';
import type { LemnetState, Orders, Purchase } from '../lemnet/lemnet-state.ts';
import { TRACK, TRACK_ROWS, type PlayerWatch } from '../lemnet/player-watch.ts';
import { affordable, bossPrices, roundBudget, shipPrices, type PricedBoss, type PricedShip } from '../lemnet/prices.ts';
import { clampToArena } from '../world/arena.ts';
import type { BossOrder, BossState, EnemyState, UnitOrder, World } from '../world/types.ts';
import { share } from './world-view.ts';

const HORIZON = 2;
const FULL_HP = 5;
const FASTEST = 150;
const LONGEST = 800;
const LOOT = 3;
/** An order leads at most this far from the player, in pixels. */
const ORDER_REACH = 500;

const yes = (value: boolean): number => (value ? 1 : 0);
const soon = (seconds: number): number => share(seconds, HORIZON);
const oneHot = <T>(all: readonly T[], one: T | null): number[] => all.map((id) => yes(id === one));

/** Rows of the track that were not flown yet are 0 and come first. */
const trackOf = (watch: PlayerWatch): number[][] => [
  ...Array.from({ length: TRACK_ROWS - watch.track.length }, () => TRACK.map(() => 0)),
  ...watch.track.map((row) => [...row]),
];

const habitsOf = (config: GameConfig, watch: PlayerWatch): number[] => {
  const { width, height } = config.rules.arena;
  return [watch.turn / Math.PI, watch.home.x / (width / 2) - 1, watch.home.y / (height / 2) - 1, watch.retreat];
};

// ---------------------------------------------------------------- the buyer

/** Everything that is for sale, in the order of the buyer's choices: ships, bosses, mini bosses. */
const goods = (config: GameConfig): (PricedShip | PricedBoss)[] => [...shipPrices(config), ...bossPrices(config)];

/** What the buyer has in hand so far. */
export interface Basket {
  strategy: StrategyId | null;
  readonly ships: EnemyTypeId[];
  readonly bosses: PricedBoss[];
  left: number;
}

export const newBasket = (config: GameConfig, round: number): Basket => ({ strategy: null, ships: [], bosses: [], left: roundBudget(config, round) });

const mayBuy = (config: GameConfig, basket: Basket, good: PricedShip | PricedBoss): boolean => {
  if (!affordable(good.price, basket.left)) return false;
  if ('type' in good) return true;
  if (good.skill === null) return basket.bosses.length === 0;
  const twin = basket.bosses.some((b) => b.boss === good.boss && b.skill === good.skill);
  return !twin && basket.bosses.every((b) => b.skill !== null) && basket.bosses.length < config.lemnet.flagship.mostMinis;
};

export interface BuyerView {
  /** Round, budget, what is left, the player's strength and habits, and how each strategy did. */
  readonly state: number[];
  readonly track: number[][];
  /** Pieces of each good in the basket. */
  readonly basket: number[];
  /** Which choices are allowed: a strategy first; then a good, or as the last one to stop. */
  readonly mask: number[];
}

/** `strength`: shield and hull of the player's ship, against the best there are. */
export function viewForBuyer(config: GameConfig, state: LemnetState, round: number, basket: Basket, strength: readonly [number, number]): BuyerView {
  const { most } = config.lemnet.budget;
  const units = basket.ships.length + basket.bosses.length;
  return {
    state: [
      share(round, most), share(roundBudget(config, round), most), share(basket.left, most), ...strength,
      ...habitsOf(config, state.watch), Math.min(1, state.damage),
      ...oneHot(STRATEGY_IDS, basket.strategy), ...oneHot(STRATEGY_IDS, state.strategy),
      ...STRATEGY_IDS.map((id) => state.record[id] ?? -1),
    ],
    track: trackOf(state.watch),
    basket: goods(config).map((good) => ('type' in good ? basket.ships.filter((id) => id === good.type).length : basket.bosses.filter((b) => b.boss === good.boss && b.skill === good.skill).length)),
    mask: basket.strategy === null ? STRATEGY_IDS.map(() => 1) : [...goods(config).map((good) => yes(mayBuy(config, basket, good))), yes(units > 0)],
  };
}

/** Takes one choice of the buyer. True when the purchase is complete. */
export function choose(config: GameConfig, basket: Basket, choice: number): boolean {
  if (basket.strategy === null) {
    const strategy = STRATEGY_IDS[choice];
    if (strategy === undefined) throw new RangeError(`No strategy ${String(choice)}`);
    basket.strategy = strategy;
    return false;
  }
  const all = goods(config);
  if (choice === all.length && basket.ships.length + basket.bosses.length > 0) return true;
  const good = all[choice];
  if (good === undefined || !mayBuy(config, basket, good)) throw new RangeError(`The buyer may not choose ${String(choice)} now`);
  if ('type' in good) basket.ships.push(good.type);
  else basket.bosses.push(good);
  basket.left -= good.price;
  return !all.some((one) => mayBuy(config, basket, one));
}

export function purchaseOf({ strategy, ships, bosses }: Basket): Purchase {
  if (strategy === null) throw new RangeError('The buyer has no strategy');
  return { strategy, fleet: { ships, bosses } };
}

// ---------------------------------------------------------------- the commander

/** Columns of a unit: place (4), speed (2), health, four kinds, which boss, pace, reach, wait, attacking, helpless. */
const UNIT_COLUMNS = 17;
const KINDS = ['ram', 'burst', 'beam', 'dual'] as const;

export interface CommanderView {
  /** Round, time, the player's defences and habits, the strategy, the ships that wait and useful things nearby. */
  readonly state: number[];
  readonly track: number[][];
  /** One row for every unit, ships first; the rest is empty. */
  readonly units: number[][];
  readonly unit_mask: number[];
  /** For every unit, which attacks it may be told to use: its own choice, then the attacks of the bosses in their order. */
  readonly attack_mask: number[][];
}

/** All attacks a boss can be ordered to use. */
const bossAttackList = (config: GameConfig): BossAttackId[] => [...new Set(config.bossOrder.flatMap((boss) => attacksOf(boss.phases.flatMap((phase) => phase.attacks))))];

const attacksOf = (attacks: BossState['def']['phases'][number]['attacks']): BossAttackId[] =>
  attacks.filter((a) => a.weight > 0 && a.ownCooldown === undefined).map((a) => a.attack);

/** The ships and bosses that take orders, in the order of their rows. */
function commanded(world: World): { readonly ships: EnemyState[]; readonly bosses: BossState[] } {
  const { field, flagship } = world.config.lemnet;
  return {
    ships: world.enemies.filter((e) => !e.dead).slice(0, field),
    bosses: world.bosses.filter((b) => !b.dead).slice(0, flagship.mostMinis),
  };
}

const commandRows = (config: GameConfig): number => config.lemnet.field + config.lemnet.flagship.mostMinis;

function placeRow(world: World, unit: { readonly pos: Vec2; readonly vel: Vec2 }): number[] {
  const { width, height } = world.config.rules.arena;
  const { pos } = world.player;
  return [
    unit.pos.x / (width / 2) - 1, unit.pos.y / (height / 2) - 1, (unit.pos.x - pos.x) / (width / 2), (unit.pos.y - pos.y) / (height / 2),
    unit.vel.x / (width / 2), unit.vel.y / (height / 2),
  ];
}

const reachOf = (enemy: EnemyState): number => {
  const { attack } = enemy.def;
  switch (attack.kind) {
    case 'ram':
      return attack.chargeDistance;
    case 'burst':
      return attack.range;
    case 'beam':
      return attack.length;
    case 'dual':
      return attack.burst.range;
  }
};

const shipRow = (world: World, e: EnemyState): number[] => [
  ...placeRow(world, e), share(e.hp, FULL_HP), ...oneHot(KINDS, e.def.attack.kind), 0,
  share(enemyDef(world.config, e.def.id).speed, FASTEST), share(reachOf(e), LONGEST), soon(e.attack.cooldown),
  yes(e.attack.phase === 'windup' || e.attack.phase === 'active'), soon(Math.max(e.frozen, e.spawning)),
];

const bossRow = (world: World, b: BossState): number[] => [
  ...placeRow(world, b), share(b.hp, b.maxHp), ...KINDS.map(() => 0), (world.config.bossOrder.indexOf(b.def) + 1) / world.config.bossOrder.length,
  b.skill === null ? 1 : 0.5, b.phase / 3, soon(b.cooldown), yes(b.running !== null), soon(Math.max(b.transition, b.vulnerable)),
];

export function viewForCommander(world: World, state: LemnetState): CommanderView {
  const { config, player, powers, run, director } = world;
  const { width, height } = config.rules.arena;
  const { ships, bosses } = commanded(world);
  const attacks = bossAttackList(config);
  const useful = world.collectables.filter((c) => !c.dead && stillHelps(world, c.kind)).sort((a, b) => distance(a.pos, player.pos) - distance(b.pos, player.pos)).slice(0, LOOT);
  const pool = player.health;
  const { field, budget, flagship } = config.lemnet;
  const pad = <T>(rows: readonly T[], length: number, blank: () => T): T[] => [...rows, ...Array.from({ length: length - rows.length }, blank)];
  const blank = (): number[] => Array.from({ length: UNIT_COLUMNS }, () => 0);
  return {
    state: [
      share(state.round, budget.most), share(run.sectorTime, 60),
      pool === null || pool.shieldMax === 0 ? 0 : pool.shield / pool.shieldMax, pool === null ? 0 : pool.hull / pool.hullMax, Math.min(1, state.damage),
      yes(powers.shield.status === 'ready'), yes(powers.shield.status === 'active'), soon(powers.shield.remaining),
      yes(powers.ionPulse.status === 'ready'), soon(powers.ionPulse.remaining), yes(run.arsenal.blaster && run.arsenal.bullets > 0), share(player.starPower, HORIZON),
      ...habitsOf(config, state.watch), ...oneHot(STRATEGY_IDS, state.strategy),
      share(state.reserve.length, field), share(director.queue.length, field),
      ...Array.from({ length: LOOT }, (_, i) => useful[i]).flatMap((c) => (c === undefined ? [0, 0, 0] : [c.pos.x / (width / 2) - 1, c.pos.y / (height / 2) - 1, 1])),
    ],
    track: trackOf(state.watch),
    units: [...pad(ships.map((e) => shipRow(world, e)), field, blank), ...pad(bosses.map((b) => bossRow(world, b)), flagship.mostMinis, blank)],
    unit_mask: [...pad(ships.map(() => 1), field, () => 0), ...pad(bosses.map(() => 1), flagship.mostMinis, () => 0)],
    attack_mask: [
      ...Array.from({ length: field }, () => [1, ...attacks.map(() => 0)]),
      ...Array.from({ length: flagship.mostMinis }, (_, i) => {
        const boss = bosses[i];
        const own = boss === undefined ? [] : attacksOf((boss.def.phases[boss.phase - 1] ?? boss.def.phases[0]).attacks);
        return [1, ...attacks.map((id) => yes(own.includes(id)))];
      }),
    ],
  };
}

/** One order of the model for one row: fly to a place or freely, hold fire or not, and the attack of a boss. */
export interface UnitChoice {
  /** 1: fly to `x`, `y`, measured from the player in `ORDER_REACH`; 0: fly as it always does. */
  readonly go: number;
  readonly x: number;
  readonly y: number;
  readonly hold: number;
  readonly attack: number;
}

/** The choices of the model as orders of the game. Rows without a unit are ignored. */
export function ordersOf(world: World, choices: readonly UnitChoice[], callReserve: boolean): Orders {
  const { config, player } = world;
  const { ships, bosses } = commanded(world);
  const attacks = bossAttackList(config);
  const goalOf = (choice: UnitChoice, size: number): Vec2 | null =>
    choice.go === 0 ? null : clampToArena(config.rules, { x: player.pos.x + choice.x * ORDER_REACH, y: player.pos.y + choice.y * ORDER_REACH }, size / 2).pos;
  const shipOrders = ships.flatMap((ship, i): [number, UnitOrder][] => {
    const choice = choices[i];
    return choice === undefined ? [] : [[ship.id, { goal: goalOf(choice, ship.def.size), hold: choice.hold !== 0 }]];
  });
  const bossOrders = bosses.flatMap((boss, i): [number, BossOrder][] => {
    const choice = choices[config.lemnet.field + i];
    return choice === undefined ? [] : [[boss.id, { goal: goalOf(choice, boss.def.size), attack: attacks[choice.attack - 1] ?? null }]];
  });
  return { ships: new Map(shipOrders), bosses: new Map(bossOrders), callReserve };
}

/** The names behind the numbers, for the training. */
export const describeAdmiral = (config: GameConfig): Readonly<Record<string, unknown>> => ({
  strategies: STRATEGY_IDS,
  goods: goods(config).map((good) => ({ name: 'type' in good ? good.type : `${good.boss}.${good.skill ?? 'whole'}`, price: good.price })),
  attacks: bossAttackList(config),
  track: TRACK,
  trackRows: TRACK_ROWS,
  unitRows: commandRows(config),
  unitColumns: UNIT_COLUMNS,
  orderReach: ORDER_REACH,
  orderEvery: config.lemnet.orderEvery,
});
