/**
 * Plain-data entity and world state. Logic lives in systems, not here.
 * All timers are "remaining seconds" counters unless named `age`.
 */
import type { DifficultyRules } from '../config/difficulty-schema.ts';
import type { GameConfig } from '../config/game-config.ts';
import type { TrialPower } from '../config/mini-boss-schema.ts';
import type {
  BossAttackId,
  BossDef,
  BossId,
  CollectableKind,
  EnemyDef,
  EnemyTypeId,
  RewardId,
  WeightedBossAttack,
} from '../config/schemas.ts';
import type { ComponentId, PerkId } from '../config/endless-schema.ts';
import type { WingmanRole } from '../config/wingmen-schema.ts';
import type { EventBus } from '../core/event-bus.ts';
import type { Rng } from '../core/rng.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { LemnetState } from '../lemnet/lemnet-state.ts';
import type { SantaSeason } from '../santa/santa-season.ts';
import type { GameEvents } from './events.ts';

export type EntityId = number;
export type GameMode = 'campaign' | 'endless';

export interface InputSnapshot {
  readonly moveX: number;
  readonly moveY: number;
  /** Keyboard flight controls; analog sticks continue to use moveX/moveY. */
  readonly turnX?: number;
  readonly thrustHeld?: boolean;
  readonly brakeHeld?: boolean;
  readonly shieldPressed: boolean;
  readonly ionPressed: boolean;
  /** Fire held down: the StarBlaster shoots at its fire interval. */
  readonly fireHeld: boolean;
  /** Beam held down: the Nose Beam fires (Endless Mode). */
  readonly beamHeld: boolean;
}

export const NO_INPUT: InputSnapshot = {
  moveX: 0,
  moveY: 0,
  shieldPressed: false,
  ionPressed: false,
  fireHeld: false,
  beamHeld: false,
};

export interface Body {
  pos: Vec2;
  prev: Vec2;
  vel: Vec2;
}

export interface PlayerState extends Body {
  facing: number;
  /** Angular velocity retained by the sandbox-style keyboard steering model. */
  turnVelocity: number;
  /** Reverse-thruster output this tick, 0 to 1. */
  braking: number;
  /** Thruster output this tick, 0 to 1: drives the flame and engine sound. */
  thrust: number;
  lives: number;
  invulnerable: number;
  starPower: number;
  glow: number;
  warped: number;
  /** Seconds since the last life lost; used by fairness invariant F7. */
  sinceHit: number;
  /** Shield and hull in Endless Mode, where they replace lives; null in the campaign. */
  health: HealthPool | null;
}

/** Endless Mode survival pools (design Section 5.1). */
export interface HealthPool {
  shield: number;
  shieldMax: number;
  /** Shield points regained per second while the Shield power-up recharges. */
  shieldRegen: number;
  hull: number;
  hullMax: number;
  /** Seconds during which further body contact does no damage. */
  contactGrace: number;
}

/** Ship upgrades kept in the hangar (design Section 7). */
export interface ShipUpgrades {
  readonly shieldMax: number;
  readonly shieldRegen: number;
  readonly hullMax: number;
}

type AttackPhase = 'idle' | 'windup' | 'active' | 'recover';
export type ChosenAttack = 'ram' | 'burst' | 'beam';

interface EnemyAttackState {
  phase: AttackPhase;
  timer: number;
  cooldown: number;
  hasToken: boolean;
  tokenWait: number;
  aim: number;
  chosen: ChosenAttack;
  travelled: number;
  beamId: EntityId | null;
}

interface EnemyBrain {
  timer: number;
  heading: number;
  toggle: boolean;
  slot: number | null;
  phase: number;
  side: 1 | -1;
}

/** What the Admiral of LemNet tells a unit: where to fly, or null to fly as it always does, and whether to hold its fire. */
export interface UnitOrder {
  readonly goal: Vec2 | null;
  readonly hold: boolean;
}

/** What it tells a boss: where to be and what to attack with, among what the boss can do. */
export interface BossOrder {
  readonly goal: Vec2 | null;
  readonly attack: BossAttackId | null;
}

export interface EnemyState extends Body {
  readonly id: EntityId;
  readonly def: EnemyDef;
  hp: number;
  heading: number;
  frozen: number;
  /** Portal telegraph before the enemy becomes active. */
  spawning: number;
  speedScale: number;
  cooldownScale: number;
  pointsScale: number;
  summoned: boolean;
  /** Whether a new one takes its place on levels where enemies return. */
  returns: boolean;
  lastPulse: number;
  brain: EnemyBrain;
  attack: EnemyAttackState;
  /** LemNet only. */
  order: UnitOrder | null;
  dead: boolean;
}

export type ProjectileKind = 'burst' | 'meteor' | 'bigMeteor' | 'skull' | 'missile';

export interface ProjectileState extends Body {
  readonly id: EntityId;
  readonly kind: ProjectileKind;
  readonly radius: number;
  readonly fromBoss: boolean;
  /** Sprite id of the enemy ship that fired it, for its art only; null for a boss. */
  readonly skin: string | null;
  life: number;
  age: number;
  turnRate: number;
  splitAfter: number;
  splitCount: number;
  splitSpeed: number;
  dead: boolean;
}

export type BeamKind = 'enemy' | 'rotLaser' | 'cosmicRay';

export interface BeamState {
  readonly id: EntityId;
  readonly kind: BeamKind;
  readonly owner: EntityId;
  readonly ownerIsBoss: boolean;
  /** Sprite id of the enemy ship that fires it, for its art only; null for a boss. */
  readonly skin: string | null;
  origin: Vec2;
  /** Beam geometry at the start of the most recent simulation tick. */
  prevOrigin: Vec2;
  angle: number;
  prevAngle: number;
  baseAngle: number;
  length: number;
  width: number;
  hitWidth: number;
  telegraph: number;
  active: number;
  age: number;
  /** Beam age at the start of the most recent simulation tick. */
  prevAge: number;
  trackRate: number;
  sweep: number;
  spin: number;
  dead: boolean;
}

export type HazardShape =
  | { type: 'circle'; x: number; y: number; r: number }
  | { type: 'rect'; x: number; y: number; w: number; h: number }
  | { type: 'band'; y: number; h: number; gapX: number; gapW: number };

export type HazardKind =
  | 'orbital'
  | 'sweep'
  | 'laserLane'
  | 'toxicCloud'
  | 'acidDrop'
  | 'tentacle'
  | 'voidBlast'
  | 'blackHole';

export interface HazardState {
  readonly id: EntityId;
  readonly kind: HazardKind;
  readonly owner: EntityId;
  shape: HazardShape;
  /** Hazard geometry at the start of the most recent simulation tick. */
  prevShape: HazardShape;
  telegraph: number;
  active: number;
  age: number;
  /** Hazard age at the start of the most recent simulation tick. */
  prevAge: number;
  speed: number;
  pull: number;
  /** Seconds the shape follows the player before locking (orbital). */
  track: number;
  dead: boolean;
}

/** A StarBlaster bullet in flight. */
export interface PlayerShot {
  readonly id: EntityId;
  pos: Vec2;
  readonly vel: Vec2;
  life: number;
  readonly damage: number;
  /** Fired by a wingman: it earns the player nothing. */
  readonly wingman?: EntityId;
  dead: boolean;
}

/** What a pilot, by rules or a trained model, does with a wingman in one step. */
export interface WingmanControls {
  /** Where to fly; a length of 1 is the top speed. */
  readonly move: Vec2;
  /** Where to point the nose; null leaves it. */
  readonly look: Vec2 | null;
  readonly fire: boolean;
  readonly ion: boolean;
  readonly beam: boolean;
}

/** What a wingman did on this call. */
interface WingmanTally {
  /** Hull taken off enemies and bosses, and the part of it on the target its role goes for. */
  damage: number;
  chosenDamage: number;
  kills: number;
  /** Shots caught that would have reached the player. */
  blocked: number;
  collected: number;
  /** Shares of its own shield and hull lost. */
  lost: number;
}

/** A friendly ship of Survival, called by a pickup for a few seconds. */
export interface WingmanState extends Body {
  readonly id: EntityId;
  readonly role: WingmanRole;
  facing: number;
  /** Seconds of play left. */
  left: number;
  /** Seconds until it is out of sight; 0 while it is on duty. */
  leaving: number;
  readonly health: HealthPool;
  /** Charge of the laser, 0 to 1. */
  energy: number;
  /** Seconds the laser stays locked. */
  overheated: number;
  shotCooldown: number;
  ionCooldown: number;
  retreating: boolean;
  /** Set by whoever flies it from outside, such as a model; null leaves it to the rules. */
  controls: WingmanControls | null;
  readonly tally: WingmanTally;
  laser: NoseBeamSegmentState | null;
  dead: boolean;
}

/** Use counters that feed mastery tracks (design Section 6). */
import type { MasteryCounter, TokenPurse } from '../../../shared/progress-contract.ts';

/** What a run takes from the hangar profile when it starts (design Section 7). */
export interface HangarSnapshot {
  readonly counters: Readonly<Record<MasteryCounter, number>>;
  readonly badges: readonly string[];
  /** Largest magazine reached; restored when Endless Mode starts. */
  readonly magazineCapacity: number;
  /** Largest energy cell reached; restored when Endless Mode starts. */
  readonly energyCapacity: number;
  /** Shield Upgrades and Hull Plates collected; 0 means the base value. */
  readonly ship: ShipUpgrades;
  /** Levels of the ship components collected; they work in Endless Mode only. */
  readonly components: Readonly<Record<ComponentId, number>>;
  /** The Alien Laser was found. */
  readonly alienLaser: boolean;
}

/** Live mastery: profile counters plus this run's uses, and badges earned. */
export interface MasteryState {
  counters: Record<MasteryCounter, number>;
  badges: Set<string>;
}

/** Run state of the StarBlaster and its magazine (design Sections 3 and 4.1). */
/**
 * Nose Beam cycle (design Section 4.2): `firing` for at most the sweep
 * duration while held, then `cooldown`; an overheat at the end of a sweep
 * turns the cooldown into a longer `locked` wait.
 */
export type NoseBeamStatus = 'ready' | 'firing' | 'cooldown' | 'locked';

export interface NoseBeamSegmentState {
  from: Vec2;
  to: Vec2;
  width: number;
}

export interface NoseBeamState {
  status: NoseBeamStatus;
  /** Last tick's clipped live geometry, used to sweep hostile projectiles against the moving beam. */
  previousSegments: NoseBeamSegmentState[];
  /** Firing: seconds fired this sweep. Cooldown and locked: seconds left. */
  timer: number;
  /** Whether the Dual Laser wing beams fire with this sweep. */
  dual: boolean;
  /** Seconds remaining in the non-damaging, post-fire rear sweep; 0 when inactive. */
  powerDown: number;
}

export interface ArsenalState {
  /** Whether the StarBlaster has been collected this run. */
  blaster: boolean;
  bullets: number;
  /** Magazine size; 0 until the Biohazard Titan grants the magazine. */
  capacity: number;
  /** Seconds until the next shot may leave. */
  cooldown: number;
  shotsFired: number;
  /** Endless Mode: seconds toward the next fabricated bullet. */
  fabricator: number;
  /** Nose Beam energy; the cell is 0 until the Cosmic Horror grants it. */
  energy: number;
  energyCapacity: number;
  /** Whether the Alien Laser was picked up this run: the beam is unavailable before (spec 20.5). */
  alienLaser: boolean;
  beam: NoseBeamState;
  /** Level whose unlock roll has been made, or 0. */
  unlockRolled: number;
  /** Active seconds until the StarBlaster pickup appears this level, or null. */
  unlockTimer: number | null;
}

export interface CollectableState {
  readonly id: EntityId;
  readonly kind: CollectableKind;
  pos: Vec2;
  life: number;
  age: number;
  fadeIn: number;
  dead: boolean;
}

interface EyeState {
  readonly id: EntityId;
  readonly boss: EntityId;
  pos: Vec2;
  life: number;
  dead: boolean;
}

export interface BossAttackRun {
  readonly id: BossAttackId;
  readonly entry: WeightedBossAttack;
  readonly duration: number;
  timer: number;
  step: number;
  spin: number;
}

interface BossMoveState {
  target: Vec2 | null;
  rest: number;
  anchor: number;
  relocate: number;
  fade: number;
}

export interface BossState extends Body {
  readonly id: EntityId;
  readonly def: BossDef;
  readonly mini: boolean;
  /** A mini boss of the campaign: its only attack; null for every other boss. */
  readonly skill: BossAttackId | null;
  readonly cooldownDivisor: number;
  /** LemNet only. */
  order: BossOrder | null;
  hp: number;
  readonly maxHp: number;
  phase: 1 | 2 | 3;
  /** Its last stand was announced (`bossRules.critical`). */
  critical: boolean;
  transition: number;
  cooldown: number;
  history: BossAttackId[];
  /** `fightTime` when its last attack began. */
  lastAttack: number;
  ownCooldowns: Partial<Record<BossAttackId, number>>;
  vulnerable: number;
  fightTime: number;
  wallBoost: number;
  slow: number;
  lastWarp: number;
  lastPulse: number;
  move: BossMoveState;
  running: BossAttackRun | null;
  /** Its score, reward and statistics are given; it leaves the field on the next tick. */
  defeated: boolean;
  dead: boolean;
}

export type FlowPhase =
  | 'intro'
  | 'active'
  | 'clear'
  | 'bossIntro'
  | 'bossFight'
  | 'bossDefeat'
  | 'gameOver'
  | 'victory';

interface SpawnRequest {
  readonly type: EnemyTypeId;
  delay: number;
  /** An extra ship, which does not return once destroyed. */
  readonly extra?: boolean;
}

export interface LevelPopulation {
  readonly type: EnemyTypeId;
  readonly count: number;
}

export interface LevelScaling {
  readonly speed: number;
  readonly cooldown: number;
  /** Enemy HP multiplier: 1 in the campaign, 1 + growth per sector in Endless. */
  readonly hpScale: number;
  readonly points: number;
}

/** What an Endless level asks for (spec 13.2); `goal` counts kills, seconds, waves or bosses. */
export type Mission =
  | { readonly id: 'killAll'; readonly goal: number }
  | { readonly id: 'hunt'; readonly goal: number; readonly target: EnemyTypeId }
  | { readonly id: 'survive'; readonly goal: number }
  | { readonly id: 'waves'; readonly goal: number; readonly size: number }
  | { readonly id: 'bosses'; readonly goal: number };
export type MissionId = Mission['id'];

export interface LevelPlan {
  readonly level: number;
  readonly kind: 'normal' | 'boss' | 'miniBoss' | 'endlessBoss';
  readonly population: readonly LevelPopulation[];
  readonly bosses: readonly BossId[];
  /** Mini bosses of Survival: the skill of each. Those of the campaign draw theirs in the run. */
  readonly skills?: readonly BossAttackId[];
  readonly attackTokens: number;
  readonly scaling: LevelScaling;
  /** Endless Mode only. */
  readonly mission: Mission | null;
}

export interface Checkpoint {
  readonly level: number;
  readonly score: number;
}

/** One spawn table item's clock: active seconds since it last appeared and missed rolls since. */
export interface SpawnClock {
  sinceSpawn: number;
  misses: number;
}

/** A roll winner waiting for its moment inside the current turn. */
interface PendingSpawn {
  readonly kind: CollectableKind;
  delay: number;
}

/** Run-wide state of the timed spawn table; survives level changes. */
export interface SpawnTableState {
  turnTimer: number;
  /** One clock per item of the table in use. */
  clocks: Partial<Record<CollectableKind, SpawnClock>>;
  pending: PendingSpawn[];
}

/** What the player did in the current level, for the score of the player. */
export interface FlightLog {
  shots: number;
  hits: number;
  /** Seconds the beam fired, and those with a target in it. */
  beamTime: number;
  beamOnTarget: number;
  kills: number;
  /** Hull lost, in whole hulls. */
  hullLost: number;
  /** Items the player could use: picked up, and vanished before that. */
  picked: number;
  missed: number;
}

interface PilotState {
  /** How the last levels went, from 0 to 1. */
  form: number;
  log: FlightLog;
}

interface Gift {
  readonly kind: CollectableKind;
  in: number;
}

/** The mark on a pair of mini bosses (bosses/boss-target.ts). */
interface BossTarget {
  boss: EntityId;
  /** The next marked boss, known shortly before the change. */
  next: EntityId | null;
  timer: number;
}

interface RunState {
  mode: GameMode;
  readonly startMode: GameMode;
  assist: boolean;
  level: number;
  /** Highest level reached across Endless continues. */
  maxLevel: number;
  score: number;
  bestScore: number;
  combo: number;
  comboTimer: number;
  progress: number;
  hitThisLevel: boolean;
  /** Survival: how well the player does (endless/pilot-score.ts). */
  pilot: PilotState;
  purpleThisLevel: number;
  spawnTable: SpawnTableState;
  unlocks: Set<RewardId>;
  arsenal: ArsenalState;
  /** Endless Mode: kills since damage was last taken (Purple Star streak). */
  streak: number;
  /** Endless Mode: Purple Stars earned by the streak and not yet placed. */
  purpleDue: number;
  /** Endless Mode: active seconds spent in the current sector. */
  sectorTime: number;
  /** Reinforcements this level has already sent (Survival). */
  reinforcements: number;
  /** Endless Mode: seconds left of the pause between two waves; 0 outside it. */
  recharge: number;
  /** Endless Mode: run perks taken so far, by how many times each was picked. */
  perks: Partial<Record<PerkId, number>>;
  /** Survival Mode: whether the run opens with the bonus perk, which a finished campaign earns. */
  bonusPerk: boolean;
  /** Endless Mode: the perks offered after a big boss, until one is chosen. */
  perkOffer: readonly PerkId[] | null;
  readonly hangar: HangarSnapshot;
  /** Endless Mode: collectable component levels of the run, 0 to their steps (spec 20.3). */
  components: Record<ComponentId, number>;
  mastery: MasteryState;
  bossesDefeated: number;
  /** Campaign: the skills of the mini bosses met so far, by level. */
  miniSkills: Partial<Record<number, readonly BossAttackId[]>>;
  /** Pickups a beaten mini boss left for this level, each with its seconds to go. */
  gifts: Gift[];
  /** A power lent for this level only. */
  trial: TrialPower | null;
  checkpoint: Checkpoint | null;
  /**
   * Save and Load Tokens the account holds, counting pickups this run
   * (accounts design Section 6.2); null where tokens cannot drop (signed
   * out, below Ace, offline or practice).
   */
  tokens: Partial<TokenPurse> | null;
  /** Santa Adventure: what the season gives the run; null in every other run. */
  santa: SantaSeason | null;
  /** LemNet: the round and its Admiral; null in every other run. */
  lemnet: LemnetState | null;
  /** A beta tester's run: the level of every part and weapon; null with the own ship. */
  testShip: number | null;
  continues: number;
  playTime: number;
  levelKillPoints: number;
  plan: LevelPlan;
}

interface FlowState {
  phase: FlowPhase;
  timer: number;
}

export type PowerStatus = 'locked' | 'ready' | 'active' | 'cooldown';

export interface PowerState {
  status: PowerStatus;
  remaining: number;
  buffered: number;
}

interface IonRing {
  /** Fixed arena-space centre captured when this pulse fires. */
  readonly origin: Vec2;
  radius: number;
  maxRadius: number;
  age: number;
  pulseId: number;
  /** Seconds to reach `maxRadius`. */
  expand: number;
  damage: number;
  /** Pixels a regular enemy is pushed outward. */
  push: number;
  /** The Ionizer's half-strength follow-up ring (P-13); never a player pulse. */
  secondary: boolean;
}

/** A Purple Star shock wave: destroys enemies and shots as its front reaches them. */
interface PurpleWave {
  readonly origin: Vec2;
  radius: number;
  readonly maxRadius: number;
}

interface PowerUps {
  shield: PowerState;
  ionPulse: PowerState;
  ring: IonRing | null;
  pulseCounter: number;
  /** Seconds until the secondary pulse fires, or null when none is due. */
  secondaryIn: number | null;
}

interface DirectorState {
  maxTokens: number;
  tokensInUse: number;
  releases: { enemy: EntityId; timer: number }[];
  slots: (EntityId | null)[];
  queue: SpawnRequest[];
  respawnPause: number;
}

interface RadarWarning {
  pos: Vec2;
  timer: number;
}

export interface SpawnerState {
  goldTimer: number;
  bombTimer: number;
  bombBatch: Vec2[];
  bossGreenTimer: number;
  bossBlueTimer: number;
  radar: RadarWarning[];
  radarPing: number;
}

export interface World {
  /** Its difficulty changes between levels, when `nextDifficulty` comes in. */
  config: GameConfig;
  /** Published while the run was under way: the next level takes it. */
  nextDifficulty: DifficultyRules | null;
  readonly rng: Rng;
  readonly events: EventBus<GameEvents>;
  readonly options: SimulationOptions;
  time: number;
  tick: number;
  nextId: EntityId;
  input: InputSnapshot;
  run: RunState;
  flow: FlowState;
  player: PlayerState;
  powers: PowerUps;
  enemies: EnemyState[];
  projectiles: ProjectileState[];
  beams: BeamState[];
  hazards: HazardState[];
  collectables: CollectableState[];
  eyes: EyeState[];
  purpleWaves: PurpleWave[];
  playerShots: PlayerShot[];
  bosses: BossState[];
  wingmen: WingmanState[];
  /** Which of a pair of mini bosses takes the damage; null without a pair. */
  target: BossTarget | null;
  director: DirectorState;
  spawners: SpawnerState;
  freeze: number;
  bossSlow: number;
}

export interface SimulationOptions {
  readonly disableInversion: boolean;
  /** Testing aid: the player is permanently shielded (admin or dev builds only, never ranked). */
  readonly invincible?: boolean;
  /** Admin testing aid: the warp key may jump to any level of the run (never ranked). */
  readonly warp?: boolean;
  /** Admin testing aid: ramming an enemy or a boss destroys it (never ranked). */
  readonly killerRam?: boolean;
}

export interface System {
  readonly id: string;
  update(world: World, dt: number): void;
}
