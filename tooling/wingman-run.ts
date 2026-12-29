/**
 * One training episode of a wingman on the real game: one call of its team in
 * Survival. A scripted pilot flies the player, the rules fly the second ship
 * of a pair, and the model flies the first. With `pilot: 'rules'` the rules
 * fly that one too: the teacher of the model, and the mark it has to beat.
 */
import { agentActionToWingman, wingmanToAgentAction, type AgentAction } from '../js/ai-agent-bridge.ts';
import { extractWingmanObservation } from '../js/modules/ai/wingman-view.ts';
import type { AgentObservation } from '../js/modules/ai/world-view.ts';
import type { GameConfig } from '../js/modules/config/game-config.ts';
import type { WingmanRole } from '../js/modules/config/wingmen-schema.ts';
import { STEP } from '../js/modules/core/game-loop.ts';
import { Rng } from '../js/modules/core/rng.ts';
import { distance } from '../js/modules/core/vec2.ts';
import { spawnCollectable } from '../js/modules/collectables/collectable-effects.ts';
import { PICKUP_EFFECTS } from '../js/modules/collectables/pickup-effects.ts';
import { stillHelps } from '../js/modules/collectables/spawn-rules.ts';
import { choosePerk } from '../js/modules/endless/perks.ts';
import { stepWorld } from '../js/modules/simulation/simulation.ts';
import { blasterStats } from '../js/modules/weapons/weapon-stats.ts';
import { callWingmen } from '../js/modules/wingmen/call-wingmen.ts';
import { nearestUseful, rulePilot } from '../js/modules/wingmen/wingman-pilots.ts';
import { nearest, targets } from '../js/modules/wingmen/targets.ts';
import { safePoint } from '../js/modules/world/arena.ts';
import { inPlay } from '../js/modules/world/in-play.ts';
import type { WingmanState, World } from '../js/modules/world/types.ts';
import { botInput } from './bot-pilot.ts';
import { newWorld, type EpisodeOptions, type StepResult } from './training-run.ts';

interface Rewards {
  /** For the damage of one shot of its blaster, on any target and on the one its role goes for. */
  readonly damage: number;
  readonly chosen: number;
  readonly kill: number;
  /** For a shot caught that would have reached the player. */
  readonly block: number;
  readonly collect: number;
  /** For losing all of its own shield and hull, or the player's. */
  readonly own: number;
  readonly player: number;
  /** A step at its place beside the player, and one out of reach of enemies while it recharges. */
  readonly near: number;
  readonly safe: number;
}

const ROLE_REWARDS: Readonly<Record<WingmanRole, Rewards>> = {
  berserker: { damage: 0.1, chosen: 0.2, kill: 1, block: 0, collect: 0, own: -1, player: -0.5, near: 0, safe: 0.01 },
  sentinel: { damage: 0.02, chosen: 0.08, kill: 0.2, block: 1, collect: 0, own: -0.5, player: -4, near: 0.005, safe: 0 },
  pirate: { damage: 0.02, chosen: 0, kill: 0.1, block: 0, collect: 2, own: -2, player: -0.5, near: 0, safe: 0 },
};
const DESTROYED = -2;
/** Toward a useful collectable, in half arenas, as for the player's ship. */
const APPROACH = 0.8;
/** Nobody gets this much nearer in one step: another one became the nearest. */
const JUMP = 0.1;
/** The team is called at some moment of the first ten seconds of the fight. */
const WARM_UP = 600;
/** Steps to wait for the fight to begin or go on; a level that never does is a fault. */
const PATIENCE = 60 * 120;
/** Below this share of its shield and hull the player is made whole, so a call lasts its time. */
const PATCH_UP = 0.35;
/** Survival drops two or three useful things a minute, too few to learn from: a Pirate finds at least this many. */
const LOOT = 2;
const LOOT_KINDS = ['greenStar', 'bullet', 'bulletPack', 'starEnergy', 'weldingSet', 'batteryPack', 'engineParts', 'armourPlate'] as const;

export interface WingmanOptions extends EpisodeOptions {
  readonly pilot?: 'model' | 'rules' | undefined;
}

export interface WingmanResult extends StepResult {
  readonly info: StepResult['info'] & {
    /** What the rules did, in the words of the model; null when the model flew. */
    readonly action: AgentAction | null;
    readonly damage: number;
    readonly blocked: number;
    readonly collected: number;
    readonly destroyed: boolean;
    readonly playerHull: number;
  };
}

export class WingmanRun {
  readonly #world: World;
  readonly #wingman: WingmanState;
  readonly #role: WingmanRole;
  readonly #rewards: Rewards;
  readonly #rules: boolean;
  readonly #maxSteps: number;
  readonly #lots: Rng;
  #steps = 0;
  #over = false;

  constructor(config: GameConfig, role: WingmanRole, options: WingmanOptions) {
    if (options.mode === 'campaign') throw new RangeError(`Wingmen fly in Survival only: no role ${role} in the campaign`);
    this.#rewards = ROLE_REWARDS[role];
    this.#rules = options.pilot === 'rules';
    this.#maxSteps = options.maxSteps ?? config.wingmen.roles[role].seconds / STEP + 1;
    this.#role = role;
    const lots = new Rng(options.seed);
    this.#lots = lots;
    this.#world = newWorld(config, 'endless', { ...options, ship: options.ship ?? lots.int(1, config.arsenal.masteryRanks) });
    this.#world.events.on('game:over', () => {
      this.#over = true;
    });
    this.#toFight();
    const wait = lots.int(0, WARM_UP);
    for (let i = 0; i < wait && !this.#over; i++) this.#advance();
    this.#toFight();
    this.#world.wingmen.length = 0;
    callWingmen(this.#world, role);
    const [first] = this.#world.wingmen;
    if (first === undefined) throw new RangeError(`No wingman came for the role ${role}`);
    this.#wingman = first;
    this.#scatter();
  }

  observe(): AgentObservation {
    return extractWingmanObservation(this.#world, this.#wingman);
  }

  step(action: AgentAction): WingmanResult {
    const world = this.#world;
    const w = this.#wingman;
    let taught: AgentAction | null = null;
    let reward = 0;
    if (!this.#over) {
      const controls = this.#rules ? rulePilot(world, w, world.wingmen.indexOf(w)) : agentActionToWingman(action);
      if (this.#rules) taught = wingmanToAgentAction(controls, w.facing);
      w.controls = controls;
      const before = { ...w.tally, player: this.#patchedHealth(), loot: this.#lootDistance() };
      this.#advance();
      reward = this.#earned(before);
      if (w.dead || w.leaving > 0) this.#over = true;
      if (w.dead) reward += DESTROYED;
      // Between two levels a wingman has nothing to decide.
      if (!this.#over) this.#toFight();
      this.#scatter();
    }
    this.#steps += 1;
    const { run, player } = world;
    return {
      ...this.observe(),
      reward,
      terminated: this.#over,
      truncated: this.#steps >= this.#maxSteps,
      info: {
        score: run.score,
        wave: run.level,
        shipTier: 1,
        kills: w.tally.kills,
        stars: w.tally.collected,
        step: this.#steps,
        level: run.level,
        mode: run.mode,
        lives: player.lives,
        bosses: world.bosses.length,
        victory: false,
        action: taught,
        damage: w.tally.damage,
        blocked: w.tally.blocked,
        collected: w.tally.collected,
        destroyed: w.dead,
        playerHull: this.#playerHealth(),
      },
    };
  }

  #advance(): void {
    const world = this.#world;
    const pool = world.player.health;
    if (pool !== null && this.#playerHealth() < PATCH_UP) {
      pool.shield = pool.shieldMax;
      pool.hull = pool.hullMax;
    }
    // A Pirate is there to collect, so the player leaves it the work.
    stepWorld(world, botInput(world, this.#role !== 'pirate'), STEP);
    const [first] = world.run.perkOffer ?? [];
    if (first !== undefined) choosePerk(world, first);
  }

  /** Keeps useful things on the field for a Pirate. */
  #scatter(): void {
    const world = this.#world;
    if (this.#role !== 'pirate' || this.#over) return;
    const { rules } = world.config;
    while (world.collectables.filter((c) => !c.dead).length < LOOT) {
      const kinds = LOOT_KINDS.filter((kind) => stillHelps(world, kind) && PICKUP_EFFECTS[kind].useful?.(world) !== false);
      if (kinds.length === 0) return;
      const pos = safePoint(rules, this.#lots, [{ pos: this.#wingman.pos, radius: rules.spawnSafety.goldStar }]);
      spawnCollectable(world, this.#lots.pick(kinds), pos, { resetsClock: false });
    }
  }

  #toFight(): void {
    for (let i = 0; !this.#over && !inPlay(this.#world); i++) {
      if (i > PATIENCE) throw new RangeError(`The fight on level ${String(this.#world.run.level)} did not begin`);
      this.#advance();
    }
  }

  /** Shield and hull of the player, 0 to 1. */
  #playerHealth(): number {
    const pool = this.#world.player.health;
    return pool === null ? 1 : (pool.shield + pool.hull) / (pool.shieldMax + pool.hullMax);
  }

  /** What the player will have when the next step begins. */
  #patchedHealth(): number {
    const share = this.#playerHealth();
    return share < PATCH_UP ? 1 : share;
  }

  #lootDistance(): number | null {
    const at = nearestUseful(this.#world, this.#wingman.pos);
    return at === null ? null : distance(at, this.#wingman.pos) / (this.#world.config.rules.arena.width / 2);
  }

  #earned(before: WingmanState['tally'] & { readonly player: number; readonly loot: number | null }): number {
    const world = this.#world;
    const w = this.#wingman;
    const rw = this.#rewards;
    const { wingmen } = world.config;
    const shot = blasterStats(world).damage * wingmen.blaster.damageShare;
    let reward = rw.damage * (w.tally.damage - before.damage) / shot + rw.chosen * (w.tally.chosenDamage - before.chosenDamage) / shot;
    reward += rw.kill * (w.tally.kills - before.kills) + rw.block * (w.tally.blocked - before.blocked);
    reward += rw.collect * (w.tally.collected - before.collected) + rw.own * (w.tally.lost - before.lost);
    reward += rw.player * Math.max(0, before.player - this.#playerHealth());
    if (distance(w.pos, world.player.pos) <= wingmen.guard.distance * 2) reward += rw.near;
    if (w.retreating) {
      const foe = nearest(targets(world), w.pos);
      if (foe === null || distance(foe.pos, w.pos) >= wingmen.retreat.distance) reward += rw.safe;
    }
    const loot = this.#lootDistance();
    if (rw.collect > 0 && before.loot !== null && loot !== null && Math.abs(before.loot - loot) <= JUMP) reward += (before.loot - loot) * APPROACH;
    return reward;
  }
}
