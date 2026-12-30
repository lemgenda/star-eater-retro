/** World construction and run/level reset helpers. */
import type { TokenPurse } from '../../../shared/progress-contract.ts';
import type { GameConfig } from '../config/game-config.ts';
import type { SpawnTables } from '../config/spawn-tables.ts';
import { REWARD_IDS, type CollectableKind, type RewardId } from '../config/schemas.ts';
import { EventBus } from '../core/event-bus.ts';
import { Rng } from '../core/rng.ts';
import { newHealthPool } from '../combat/health-pool.ts';
import { campaignComponents, componentsFromHangar, valueAt } from '../endless/components.ts';
import { EMPTY_HANGAR, newMastery } from '../mastery/mastery-tracker.ts';
import { planLevel } from '../progression/level-planner.ts';
import type { LemnetState } from '../lemnet/lemnet-state.ts';
import type { SantaEntry } from '../santa/santa-season.ts';
import type { GameEvents } from './events.ts';
import {
  type ArsenalState,
  type Checkpoint,
  type FlightLog,
  type GameMode,
  type HangarSnapshot,
  type HealthPool,
  NO_INPUT,
  type PlayerState,
  type PowerState,
  type SimulationOptions,
  type SpawnClock,
  type SpawnerState,
  type SpawnTableState,
  type World,
} from './types.ts';

export interface NewRunOptions {
  readonly seed: number;
  readonly mode: GameMode;
  readonly assist: boolean;
  readonly startLevel?: number;
  readonly options?: SimulationOptions;
  /**
   * Dev practice only: a run that starts past bosses gets their rewards, and
   * one that starts past the StarBlaster unlock window gets the gun.
   */
  readonly practiceRewards?: boolean;
  /** Start with the StarBlaster and a full magazine (Endless, dev practice). */
  readonly armed?: boolean;
  /** The hangar profile; a run without one starts from nothing. */
  readonly hangar?: HangarSnapshot;
  /** False for a player who skipped the campaign: Survival then opens without the bonus perk. Default true. */
  readonly bonusPerk?: boolean;
  /** The account's tokens of the kinds that may drop; omitted where none can. */
  readonly tokens?: Partial<TokenPurse>;
  /** A Santa Adventure run: the values of the season and what the player has so far. */
  readonly santa?: SantaEntry;
  /** A LemNet run: its Admiral. */
  readonly lemnet?: LemnetState;
  /** A beta tester's Survival run with every part and weapon at this level. */
  readonly testShip?: number;
}

/** How a run starts at a later level: with what the bosses and the unlock window before it would have given. */
export const practiceStart = (config: GameConfig, level: number): Pick<NewRunOptions, 'startLevel' | 'practiceRewards' | 'armed'> => ({
  startLevel: level,
  practiceRewards: true,
  armed: level > config.arsenal.starBlaster.unlock.toLevel,
});

function passedRewards(config: GameConfig, opts: NewRunOptions): RewardId[] {
  if (opts.practiceRewards !== true || opts.startLevel === undefined) return [];
  const level = opts.startLevel;
  return config.bossOrder
    .filter((b) => b.level < level)
    .flatMap((b) => (b.bonusReward === undefined ? [b.reward] : [b.reward, b.bonusReward]));
}

/**
 * A magazine starts full when the gun comes with it; otherwise it starts
 * empty. `stored` is the hangar's magazine, restored in Endless Mode.
 * `storedEnergy` is the hangar's energy cell for an Endless run, or null
 * for a run without the cell; the cell starts full.
 */
function newArsenal(
  config: GameConfig,
  armed: boolean,
  hasMagazine: boolean,
  stored = 0,
  storedEnergy: number | null = null,
  alienLaser = false,
): ArsenalState {
  const m = config.arsenal.starBlaster.magazine;
  const base = armed || hasMagazine ? m.unlockCapacity : 0;
  const capacity = armed ? Math.max(base, Math.min(m.maxCapacity, stored)) : base;
  const e = config.arsenal.noseBeam.energy;
  const energy = storedEnergy === null ? 0 : Math.max(e.unlockCapacity, Math.min(e.maxCapacity, storedEnergy));
  return {
    blaster: armed,
    bullets: armed ? capacity : 0,
    capacity,
    cooldown: 0,
    shotsFired: 0,
    fabricator: 0,
    energy,
    energyCapacity: energy,
    alienLaser,
    beam: { status: 'ready', timer: 0, dual: false, powerDown: 0, previousSegments: [] },
    unlockRolled: 0,
    unlockTimer: null,
  };
}

export const newPower = (unlocked: boolean): PowerState => ({
  status: unlocked ? 'ready' : 'locked',
  remaining: 0,
  buffered: 0,
});

/** Fresh clocks for a table: an item is ready at once, except one that is earned by play. */
export function newSpawnTable(config: GameConfig, table: keyof SpawnTables): SpawnTableState {
  const t = config.spawnTables[table];
  const clocks: Partial<Record<CollectableKind, SpawnClock>> = {};
  for (const kind of t.kinds) {
    const item = t.items[kind];
    clocks[kind] = { sinceSpawn: item === undefined || item.earned === true ? 0 : item.cooldown, misses: 0 };
  }
  return { turnTimer: t.spawnTime, clocks, pending: [] };
}

export function newSpawners(): SpawnerState {
  return {
    goldTimer: 0,
    bombTimer: 0,
    bombBatch: [],
    bossGreenTimer: 0,
    bossBlueTimer: 0,
    radar: [],
    radarPing: 0,
  };
}

function newPlayer(config: GameConfig, lives: number, health: HealthPool | null): PlayerState {
  const center = { x: config.rules.arena.width / 2, y: config.rules.arena.height / 2 };
  return {
    pos: { ...center },
    prev: { ...center },
    vel: { x: 0, y: 0 },
    facing: -Math.PI / 2,
    turnVelocity: 0,
    braking: 0,
    thrust: 0,
    lives,
    invulnerable: 0,
    starPower: 0,
    glow: 0,
    warped: 0,
    sinceHit: Infinity,
    health,
  };
}

function startingLives(config: GameConfig, assist: boolean): number {
  const p = config.rules.player;
  return Math.min(p.maxLives, p.startLives + (assist ? p.assistLives : 0));
}

/** An empty log of what the player did in a level. */
export const newFlightLog = (): FlightLog => ({ shots: 0, hits: 0, beamTime: 0, beamOnTarget: 0, kills: 0, hullLost: 0, picked: 0, missed: 0 });

export function createWorld(config: GameConfig, opts: NewRunOptions): World {
  const rng = new Rng(opts.seed);
  const endless = opts.mode === 'endless';
  const level = opts.startLevel ?? (endless ? config.progression.endless.startLevel : 1);
  const unlocks = new Set<RewardId>(endless ? REWARD_IDS : passedRewards(config, opts));
  const lives = startingLives(config, opts.assist);
  const checkpoint: Checkpoint | null = endless ? { level, score: 0 } : null;
  const hangar = opts.hangar ?? EMPTY_HANGAR;
  const parts = config.endless.components;
  const components = endless ? componentsFromHangar(config.endless, hangar) : campaignComponents(config.endless, hangar);
  return {
    config,
    nextDifficulty: null,
    rng,
    events: new EventBus<GameEvents>(),
    options: opts.options ?? { disableInversion: false },
    time: 0,
    tick: 0,
    nextId: 1,
    input: NO_INPUT,
    run: {
      mode: opts.mode,
      startMode: opts.mode,
      assist: opts.assist,
      level,
      maxLevel: level,
      score: 0,
      bestScore: 0,
      combo: 0,
      comboTimer: 0,
      progress: 0,
      hitThisLevel: false,
      purpleThisLevel: 0,
      spawnTable: newSpawnTable(config, opts.santa === undefined ? opts.mode : 'santa'),
      unlocks,
      arsenal: newArsenal(
        config,
        endless || (opts.armed ?? false),
        unlocks.has('ammoStorage'),
        endless ? Math.max(hangar.magazineCapacity, valueAt(parts.ammoMagazine, components.ammoMagazine)) : 0,
        endless ? Math.max(hangar.energyCapacity, valueAt(parts.energyCell, components.energyCell)) : null,
        endless && hangar.alienLaser,
      ),
      components,
      streak: 0,
      pilot: { form: endless && opts.bonusPerk === false ? config.difficulty.pilot.newcomerStart : config.difficulty.pilot.start, log: newFlightLog() },
      purpleDue: 0,
      sectorTime: 0,
      reinforcements: 0,
      recharge: 0,
      perks: {},
      bonusPerk: opts.bonusPerk ?? true,
      perkOffer: null,
      hangar,
      mastery: newMastery(hangar),
      bossesDefeated: endless ? config.bossOrder.length : 0,
      miniSkills: {},
      gifts: [],
      trial: null,
      checkpoint,
      tokens: opts.tokens === undefined ? null : { ...opts.tokens },
      santa: null,
      lemnet: opts.lemnet ?? null,
      testShip: null,
      continues: 0,
      playTime: 0,
      levelKillPoints: 0,
      plan: planLevel(config, level, rng),
    },
    flow: { phase: 'intro', timer: config.rules.levelFlow.intro },
    player: newPlayer(
      config,
      endless ? 1 : lives,
      endless
        ? newHealthPool(config.endless, {
            ...hangar.ship,
            hullMax: Math.max(hangar.ship.hullMax, valueAt(parts.structuralIntegrity, components.structuralIntegrity)),
          })
        : null,
    ),
    powers: {
      shield: newPower(unlocks.has('shield')),
      ionPulse: newPower(unlocks.has('ionPulse')),
      ring: null,
      pulseCounter: 0,
      secondaryIn: null,
    },
    enemies: [],
    projectiles: [],
    beams: [],
    hazards: [],
    collectables: [],
    eyes: [],
    purpleWaves: [],
    playerShots: [],
    bosses: [],
    wingmen: [],
    target: null,
    director: {
      maxTokens: 1,
      tokensInUse: 0,
      releases: [],
      slots: Array.from({ length: config.rules.director.slots }, () => null),
      queue: [],
      respawnPause: 0,
    },
    spawners: newSpawners(),
    freeze: 0,
    bossSlow: 0,
  };
}

export const allocateId = (world: World): number => world.nextId++;

/** Remove every transient entity (level change, continue). */
export function clearArena(world: World): void {
  world.enemies.length = 0;
  world.projectiles.length = 0;
  world.beams.length = 0;
  world.hazards.length = 0;
  world.collectables.length = 0;
  world.eyes.length = 0;
  world.purpleWaves.length = 0;
  world.playerShots.length = 0;
  world.bosses.length = 0;
  world.target = null;
  world.director.tokensInUse = 0;
  world.director.releases.length = 0;
  world.director.queue.length = 0;
  world.director.respawnPause = 0;
  world.director.slots.fill(null);
  world.powers.ring = null;
  world.powers.secondaryIn = null;
  world.freeze = 0;
  world.bossSlow = 0;
  world.player.warped = 0;
}

/** Compact arrays in place, dropping dead entities. */
export function sweepDead(world: World): void {
  const compact = (list: { dead: boolean }[]): void => {
    let w = 0;
    for (const item of list) if (!item.dead) list[w++] = item;
    list.length = w;
  };
  compact(world.enemies);
  compact(world.projectiles);
  compact(world.beams);
  compact(world.hazards);
  compact(world.collectables);
  compact(world.eyes);
  compact(world.playerShots);
  compact(world.bosses);
  compact(world.wingmen);
}

