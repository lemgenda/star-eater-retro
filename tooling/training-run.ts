/**
 * One training episode on the real game: the model's action goes in, the
 * simulation of the game takes one step, and what the model sees comes out
 * with a reward. No rule of the game is written here, so a changed rule
 * reaches the training with the code. The rewards are the only thing of the
 * training itself.
 */
import { agentActionToSnapshot, SHIP_ROLES, type AgentAction, type ShipRole } from '../js/ai-agent-bridge.ts';
import { collectableValue, EPISODE_TICKS, extractWorldObservation, type AgentObservation } from '../js/modules/ai/world-view.ts';
import type { GameConfig } from '../js/modules/config/game-config.ts';
import { STEP } from '../js/modules/core/game-loop.ts';
import { choosePerk } from '../js/modules/endless/perks.ts';
import { startRun, stepWorld } from '../js/modules/simulation/simulation.ts';
import type { GameMode, InputSnapshot, World } from '../js/modules/world/types.ts';
import { practiceStart } from '../js/modules/world/world.ts';
import { onLevelWon } from '../js/modules/progression/level-end.ts';

interface Rewards {
  readonly survive: number;
  readonly hit: number;
  readonly kill: number;
  readonly star: number;
  readonly dmg: number;
  readonly safeDist: number;
  readonly shieldUse: number;
}

/** Every role flies the player's ship; a role is a set of rewards (values of the owner). */
const ROLE_REWARDS: Readonly<Record<ShipRole, Rewards>> = {
  campaign: { survive: 0.002, hit: 0.25, kill: 1, star: 0.6, dmg: -0.4, safeDist: 0, shieldUse: 0 },
  autopilot: { survive: 0.01, hit: 0, kill: 0, star: 0.1, dmg: -1.5, safeDist: 0.015, shieldUse: 0.08 },
  shepherd: { survive: 0.008, hit: 0.1, kill: 0.3, star: 0.5, dmg: -1, safeDist: 0.01, shieldUse: 0.04 },
  ant: { survive: 0.004, hit: 0.05, kill: 0.2, star: 1.5, dmg: -0.6, safeDist: 0.005, shieldUse: 0.02 },
  hunter: { survive: 0.001, hit: 0.35, kill: 1.6, star: 0.2, dmg: -0.35, safeDist: 0, shieldUse: 0 },
  assassin: { survive: 0.002, hit: 0.45, kill: 2, star: 0.3, dmg: -0.4, safeDist: 0, shieldUse: 0 },
  admiral: { survive: -0.002, hit: -0.2, kill: -0.8, star: -0.4, dmg: 1.2, safeDist: -0.01, shieldUse: 0 },
};
const LIFE_LOST = 1.5;
const LEVEL_CLEARED = 3;
const WAVE_CLEARED = 2;
const UPGRADE = 1.5;
const RUN_ENDED = -2;
const APPROACH = 0.8;
/** No ship gets this much nearer in one step: another collectable became the nearest. */
const JUMP = 0.1;
/** Hugging a wall, pushing on into it, and steering away from it. */
const WALL = { from: 0.85, near: -0.08, pushing: -0.02, leaving: 0.015 } as const;

/** What one step earned. */
export interface Outcome {
  readonly reward: number;
  readonly terminated: boolean;
}

export interface EpisodeOptions {
  readonly seed: number;
  readonly role?: string | undefined;
  readonly mode?: GameMode | undefined;
  /** The level to start at; the first of the mode when left out. */
  readonly level?: number | undefined;
  readonly maxSteps?: number | undefined;
  /** Every part and weapon at this level, 1 to 10, for Survival; the bare ship when left out. */
  readonly ship?: number | undefined;
}

export interface StepResult extends AgentObservation, Outcome {
  readonly truncated: boolean;
  readonly info: {
    readonly score: number;
    readonly wave: number;
    readonly shipTier: number;
    readonly kills: number;
    readonly stars: number;
    readonly step: number;
    readonly level: number;
    readonly mode: GameMode;
    readonly lives: number;
    readonly bosses: number;
    readonly victory: boolean;
  };
}

const roleOf = (name: string | undefined): ShipRole => SHIP_ROLES.find((role) => role === name) ?? 'campaign';

export function newWorld(config: GameConfig, mode: GameMode, options: EpisodeOptions): World {
  const { level } = options;
  const survival = config.progression.endless.startLevel;
  if (level !== undefined && level >= survival !== (mode === 'endless')) {
    throw new RangeError(`The campaign has the levels 1 to ${String(survival - 1)}, Survival starts at ${String(survival)}: no level ${String(level)} in ${mode}`);
  }
  const start = level === undefined ? {} : practiceStart(config, level);
  const testShip = options.ship === undefined ? {} : { testShip: options.ship };
  return startRun(config, { seed: options.seed, mode, assist: false, ...start, ...testShip });
}

export class TrainingRun {
  readonly #world: World;
  readonly #rewards: Rewards;
  readonly #maxSteps: number;
  #steps = 0;
  #reward = 0;
  #kills = 0;
  #stars = 0;
  #upgrades = 0;
  #bosses = 0;
  #hits = 0;
  #over = false;
  #victory = false;

  /** `world` is a run that somebody else began, such as the recorded one of a player. */
  constructor(config: GameConfig, options: EpisodeOptions, world?: World) {
    const role = roleOf(options.role);
    this.#rewards = ROLE_REWARDS[role];
    this.#maxSteps = options.maxSteps ?? EPISODE_TICKS;
    this.#world = world ?? newWorld(config, options.mode ?? (role === 'campaign' ? 'campaign' : 'endless'), options);
    this.#listen();
  }

  observe(): AgentObservation {
    return extractWorldObservation(this.#world);
  }

  /** One step with the controls of a player, whose `action` the model would call it; the player chooses the perks. */
  play(input: InputSnapshot, action: AgentAction): Outcome {
    this.#reward = this.#rewards.survive;
    this.#hits = 0;
    if (!this.#over) {
      const before = this.#starDistance();
      stepWorld(this.#world, input, STEP);
      if (this.#hits > 0) this.#reward += this.#rewards.hit;
      this.#reward += this.#position(action) + this.#approach(before);
    }
    this.#steps += 1;
    return { reward: this.#reward, terminated: this.#over };
  }

  step(action: AgentAction): StepResult {
    const world = this.#world;
    const outcome = this.play(agentActionToSnapshot(action), action);
    if (!outcome.terminated) this.#choosePerk();
    const { run } = world;
    return {
      ...this.observe(),
      ...outcome,
      truncated: this.#steps >= this.#maxSteps,
      info: {
        score: run.score,
        wave: run.level,
        shipTier: 1 + this.#upgrades,
        kills: this.#kills,
        stars: this.#stars,
        step: this.#steps,
        level: run.level,
        mode: run.mode,
        lives: world.player.lives,
        bosses: this.#bosses,
        victory: this.#victory,
      },
    };
  }

  /** The events of the game are what earns a reward. */
  #listen(): void {
    const { events } = this.#world;
    const rw = this.#rewards;
    const upgrade = (): void => {
      this.#upgrades += 1;
      this.#reward += UPGRADE * (1 + Math.max(0, 1 - this.#steps / this.#maxSteps));
    };
    // Several hits of one step count once: a beam hits on every step.
    events.on('shot:hit', () => {
      this.#hits += 1;
    });
    events.on('boss:damaged', () => {
      this.#hits += 1;
    });
    events.on('enemy:killed', () => {
      this.#kills += 1;
      this.#reward += rw.kill;
    });
    events.on('boss:defeated', () => {
      this.#kills += 1;
      this.#bosses += 1;
      this.#reward += rw.kill;
    });
    events.on('collectable:collected', (e) => {
      if (e.swept) return;
      this.#stars += 1;
      this.#reward += rw.star * collectableValue(e.kind);
    });
    events.on('player:hit', () => {
      this.#reward += rw.dmg * LIFE_LOST;
    });
    // Losing the whole hull and shield of Survival costs as much as all lives of the campaign.
    events.on('player:damaged', (e) => {
      const { health } = this.#world.player;
      const { startLives } = this.#world.config.rules.player;
      if (health !== null) this.#reward += (rw.dmg * LIFE_LOST * startLives * e.amount) / (health.shieldMax + health.hullMax);
    });
    events.on('powerup:changed', (e) => {
      if (e.id === 'shield' && e.status === 'active') this.#reward += rw.shieldUse;
    });
    onLevelWon(events, () => {
      this.#reward += LEVEL_CLEARED;
    });
    events.on('wave:cleared', () => {
      this.#reward += WAVE_CLEARED;
    });
    events.on('powerup:unlocked', upgrade);
    events.on('component:raised', upgrade);
    events.on('game:over', () => {
      this.#over = true;
      this.#reward += RUN_ENDED;
    });
    events.on('game:victory', () => {
      this.#over = true;
      this.#victory = true;
    });
  }

  /** The game waits for a choice; the order of an offer is drawn by lot, so the first will do. */
  #choosePerk(): void {
    const [first] = this.#world.run.perkOffer ?? [];
    if (first !== undefined) choosePerk(this.#world, first);
  }

  /** Distance to the nearest collectable in half arenas; null without one. */
  #starDistance(): number | null {
    const { collectables, player, config } = this.#world;
    const { width, height } = config.rules.arena;
    const away = collectables.map((c) => Math.hypot(((c.pos.x - player.pos.x) / width) * 2, ((c.pos.y - player.pos.y) / height) * 2));
    return away.length === 0 ? null : Math.min(...away);
  }

  /** Nearer to a collectable is better; one that came or went in this step does not count. */
  #approach(before: number | null): number {
    const after = this.#starDistance();
    if (before === null || after === null || Math.abs(before - after) > JUMP) return 0;
    return (before - after) * APPROACH;
  }

  #position(action: AgentAction): number {
    const { player, config, enemies, bosses } = this.#world;
    const { width, height } = config.rules.arena;
    const x = (player.pos.x / width) * 2 - 1;
    const y = (player.pos.y / height) * 2 - 1;
    let reward = 0;
    if (this.#rewards.safeDist !== 0) {
      for (const { pos } of [...enemies, ...bosses]) {
        reward += this.#rewards.safeDist * Math.min(1, Math.hypot(((pos.x - player.pos.x) / width) * 2, ((pos.y - player.pos.y) / height) * 2));
      }
    }
    const nearX = Math.abs(x) > WALL.from;
    const nearY = Math.abs(y) > WALL.from;
    if (!nearX && !nearY) return reward;
    const { moveX, moveY } = agentActionToSnapshot(action);
    const outward = (nearX && x * moveX > 0) || (nearY && y * moveY > 0);
    return reward + WALL.near + (outward ? WALL.pushing : moveX !== 0 || moveY !== 0 ? WALL.leaving : 0);
  }
}
