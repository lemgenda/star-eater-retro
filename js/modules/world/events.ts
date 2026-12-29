import type { TokenKind } from '../../../shared/progress-contract.ts';
import type {
  BossAttackId,
  BossId,
  CollectableKind,
  EnemyTypeId,
  RewardId,
  StrikeId,
} from '../config/schemas.ts';
import type { ComponentId, PerkId, PerkOfferReason } from '../config/endless-schema.ts';
import type { HeadStart } from '../config/mini-boss-schema.ts';
import type { Vec2 } from '../core/vec2.ts';
import type { ChosenAttack, EntityId, FlowPhase, Mission, NoseBeamStatus, PowerStatus, ProjectileKind } from './types.ts';

import type { WingmanRole } from '../config/wingmen-schema.ts';
import type { KillCause } from '../../../shared/stats-contract.ts';
export type PowerUpId = 'shield' | 'ionPulse' | 'starPower' | 'radar';
export type HitSource = 'contact' | 'projectile' | 'beam' | 'hazard' | 'boss';

/** Domain events emitted by the simulation (queued, flushed after a tick). */
export interface GameEvents {
  'flow:phase': { phase: FlowPhase; level: number };
  /** `mission`: Endless Mode only. */
  'level:started': { level: number; isBoss: boolean; mission: Mission | null };
  'wave:started': { wave: number };
  'reinforcements:called': { count: number };
  /** A wave was beaten and another follows after `seconds`. */
  'wave:cleared': { wave: number; goal: number; seconds: number };
  /** Play begins with what the mini bosses of the level before gave. */
  'headStart:given': { rewards: HeadStart };
  'level:cleared': { level: number; bonus: number; noHit: boolean };
  /** A life lost, or in Endless Mode the hull destroyed (`hullDestroyed`). */
  'player:hit': { livesLeft: number; source: HitSource; hullDestroyed: boolean };
  'player:died': { score: number; level: number };
  'player:lifeGained': { lives: number };
  'player:absorbed': { source: HitSource };
  'player:damaged': { amount: number; shield: number; hull: number; source: HitSource };
  'enemy:spawning': { id: EntityId; type: EnemyTypeId; pos: Vec2 };
  'enemy:spawned': { id: EntityId; type: EnemyTypeId };
  'enemy:killed': {
    id: EntityId;
    type: EnemyTypeId;
    points: number;
    /** `wingman`: it counts for the mission, not for the player. */
    cause: KillCause | 'wingman';
    pos: Vec2;
  };
  'enemy:attackStarted': { id: EntityId; kind: ChosenAttack };
  'collectable:spawned': { id: EntityId; kind: CollectableKind };
  'collectable:collected': {
    kind: CollectableKind;
    score: number;
    combo: number;
    pos: Vec2;
    /** Collected by the sweep at a clear, not by touch: it flies to the ship. */
    swept: boolean;
  };
  'collectable:expired': { kind: CollectableKind };
  /** Touched while its component is already at its maximum: taken off the field with no effect (spec 20.3). */
  'collectable:refused': { kind: CollectableKind; pos: Vec2 };
  /** A collectable component rose one level (spec 20.3). */
  'component:raised': { id: ComponentId; level: number; value: number };
  /** Taken off the field uncollected by a clear or a boss defeat (Gold Stars, Azure Bombs). */
  'collectable:removed': { kind: CollectableKind };
  'powerup:changed': { id: PowerUpId; status: PowerStatus | 'passive' };
  'powerup:unlocked': { id: RewardId };
  'radar:ping': { positions: readonly Vec2[]; lead: number };
  'freeze:started': { duration: number };
  'ion:fired': { radius: number; secondary: boolean };
  'weapon:unlocked': { weapon: 'starBlaster' | 'noseBeam' };
  'weapon:fired': { weapon: 'starBlaster' | 'noseBeam'; pos: Vec2; angle: number };
  'shot:deflected': { pos: Vec2 };
  /** A StarBlaster shot hit something (accuracy statistics, hit effect). */
  /** `wingman` marks a shot that is not the player's. */
  'shot:hit': { target: 'enemy' | 'projectile' | 'boss'; pos: Vec2; heading: number; wingman?: boolean };
  /** An enemy projectile hit the ship or its shield, or was shot down (presentation only). */
  'projectile:hit': { kind: ProjectileKind; skin: string | null; radius: number; pos: Vec2; heading: number };
  'mastery:badge': { track: string; badge: string };
  /** A Save or Load Token was picked up; the account learns of it from the session. */
  'token:collected': { kind: TokenKind };
  /** Santa Adventure: the account's nickname token was picked up. */
  'nickToken:collected': Record<string, never>;
  'scrap:collected': { kind: 'bullet' | 'energy'; from: Vec2 };
  'ammo:changed': { bullets: number; capacity: number };
  'energy:changed': { energy: number; capacity: number };
  /** Nose Beam cycle changes; `overheated` when a sweep ends in a lock. */
  'beam:changed': { status: NoseBeamStatus; overheated: boolean };
  /** `skill`: a mini boss of the campaign and its only attack. */
  'boss:intro': { boss: BossId; mini: boolean; skill: BossAttackId | null };
  /** The mark of a pair of mini bosses was drawn anew. */
  'boss:targeted': { id: EntityId };
  'boss:damaged': { boss: BossId; hp: number; max: number; amount: number };
  'boss:phase': { boss: BossId; phase: 1 | 2 | 3 };
  /** Once per boss: it is nearly beaten (`bossRules.critical`). */
  'boss:critical': { boss: BossId };
  'boss:attack': { boss: BossId; attack: BossAttackId };
  /** A beam or danger zone can hurt from now on, or a big meteor bursts (presentation only). */
  'danger:struck': { kind: StrikeId };
  'boss:vulnerable': { boss: BossId; duration: number };
  /** `last`: no other boss of the level is left. */
  'boss:defeated': { boss: BossId; skill: BossAttackId | null; reward: RewardId | null; score: number; pos: Vec2; size: number; last: boolean };
  'wingmen:arrived': { role: WingmanRole; count: number; seconds: number };
  'wingmen:left': { role: WingmanRole };
  'wingman:fired': { role: WingmanRole; pos: Vec2; angle: number };
  'wingman:pulse': { role: WingmanRole; pos: Vec2; radius: number };
  'wingman:destroyed': { role: WingmanRole; pos: Vec2 };
  'warp:countdown': { seconds: number };
  'score:changed': { score: number; delta: number };
  'combo:changed': { combo: number };
  'checkpoint:reached': { level: number; score: number };
  'perk:offered': { choices: readonly PerkId[]; reason: PerkOfferReason };
  'perk:chosen': { perk: PerkId; count: number };
  'game:over': { score: number; level: number; canContinue: boolean };
  'game:victory': { score: number };
  'design:warning': { message: string };
}
