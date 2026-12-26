/**
 * What the showroom of the sandbox shows: one boss in one phase, or one kind
 * of enemy, fought by the rules of the game in a real game world. The ship
 * flies by itself, takes hits as in the game and never runs out of lives.
 */
import { createBoss } from '../js/modules/bosses/boss-system.ts';
import { bossDef, enemyDef, loadConfig } from '../js/modules/config/game-config.ts';
import type { BossAttackId, BossDef, BossId, EnemyDef, EnemyTypeId } from '../js/modules/config/schemas.ts';
import type { Vec2 } from '../js/modules/core/vec2.ts';
import { createEnemy } from '../js/modules/enemies/enemy-factory.ts';
import { startLevel } from '../js/modules/progression/level-flow.ts';
import { startRun, stepWorld } from '../js/modules/simulation/simulation.ts';
import { safePoint } from '../js/modules/world/arena.ts';
import { NO_INPUT, type ChosenAttack, type InputSnapshot, type World } from '../js/modules/world/types.ts';

export type Phase = 1 | 2 | 3;
export interface BossAct {
  readonly kind: 'boss';
  readonly id: BossId;
  readonly phase: Phase;
  /** The only attack it makes; null for all of the phase, as in the game. */
  readonly attack: BossAttackId | null;
  readonly enraged: boolean;
}
export interface EnemyAct {
  readonly kind: 'enemy';
  readonly id: EnemyTypeId;
  readonly count: number;
  /** The only attack it makes, `none` to watch it move, or null for all it has. */
  readonly attack: ChosenAttack | 'none' | null;
}
export type Act = BossAct | EnemyAct;
export const SHIP_PATHS = ['circle', 'still', 'pointer'] as const;
export type ShipPath = (typeof SHIP_PATHS)[number];

const config = loadConfig();
const { arena, bossRules, spawnSafety } = config.rules;
export const SHOWN_BOSSES: readonly BossDef[] = config.bossOrder;
export const SHOWN_ENEMIES: readonly EnemyDef[] = config.enemiesByIndex;

/** Seconds of one round of the ship. */
const LAP = 9;
/** The ship rests this near to where it wants to be. */
const NEAR = 24;

/** The attacks of a boss in a phase. */
export const attacksOf = (id: BossId, phase: Phase): BossAttackId[] => (bossDef(config, id).phases[phase - 1]?.attacks ?? []).map(({ attack }) => attack);

/** The attacks a kind of enemy can choose from. */
export function choicesOf(id: EnemyTypeId): ChosenAttack[] {
  const { kind } = enemyDef(config, id).attack;
  return kind === 'dual' ? ['burst', 'beam'] : [kind];
}

/** The hull of a boss at the start of a phase. */
const shareOf = (phase: Phase): number => (phase === 1 ? 1 : phase === 2 ? bossRules.phase2 : bossRules.phase3);

function shownBoss({ id, attack, enraged }: BossAct): BossDef {
  const def = bossDef(config, id);
  const [one, two, three] = def.phases;
  const only = <P extends BossDef['phases'][number]>(phase: P): P =>
    attack === null ? phase : { ...phase, attacks: phase.attacks.filter((entry) => entry.attack === attack) };
  return { ...def, enrageAfter: enraged ? 0 : Infinity, phases: [only(one), only(two), only(three)] };
}

function shownEnemy({ id, attack }: EnemyAct): EnemyDef {
  const def = enemyDef(config, id);
  if (def.attack.kind !== 'dual' || attack === null || attack === 'none') return def;
  return { ...def, attack: { ...def.attack, burstWeight: attack === 'burst' ? 1 : 0 } };
}

export class ShowroomWorld {
  readonly world: World;
  readonly act: Act;
  readonly #enemy: EnemyDef | null;
  path: ShipPath = 'circle';
  /** Where the pointer is, in arena units. */
  pointer: Vec2 = { x: arena.width / 2, y: arena.height * 0.75 };

  constructor(act: Act, seed = 1) {
    this.act = act;
    this.#enemy = act.kind === 'enemy' ? shownEnemy(act) : null;
    const level = act.kind === 'boss' ? bossDef(config, act.id).level : enemyDef(config, act.id).levels[0];
    this.world = startRun(config, { seed, mode: 'campaign', assist: false, startLevel: level });
    const { run, player, flow } = this.world;
    // The level of the game with nobody in it: who is on show comes in here.
    run.plan = { ...run.plan, population: [], bosses: [] };
    startLevel(this.world);
    flow.timer = 0;
    player.invulnerable = 0;
    player.pos = { ...this.pointer };
    player.prev = { ...this.pointer };
    if (act.kind === 'boss') {
      const boss = createBoss(this.world, shownBoss(act), false, 0, 1);
      // One phase earlier with the hull of this one: the change plays as in the game.
      boss.phase = act.phase === 3 ? 2 : 1;
      this.#holdBoss();
    }
  }

  /** Whoever is on show attacks as soon as it can. */
  attackNow(): void {
    for (const boss of this.world.bosses) {
      boss.cooldown = 0;
      for (const id of Object.keys(boss.ownCooldowns) as BossAttackId[]) boss.ownCooldowns[id] = 0;
    }
    for (const enemy of this.world.enemies) if (enemy.attack.phase === 'idle') enemy.attack.cooldown = 0;
  }

  step(dt: number): void {
    const { world } = this;
    // No stars and no bombs: nothing ends the level, and nothing covers the show.
    world.collectables.length = 0;
    world.director.queue.length = 0;
    world.player.lives = config.rules.player.maxLives;
    if (this.act.kind === 'boss') this.#holdBoss();
    else this.#holdEnemies(this.act);
    stepWorld(world, this.#flight(), dt);
  }

  /** Keeps the boss in its phase, and its only attack from being skipped as a repeat. */
  #holdBoss(): void {
    if (this.act.kind !== 'boss') return;
    for (const boss of this.world.bosses) {
      boss.hp = boss.maxHp * shareOf(this.act.phase);
      if (this.act.attack === null) continue;
      boss.history.length = 0;
      boss.lastWarp = -Infinity;
    }
  }

  #holdEnemies({ count, attack }: EnemyAct): void {
    const { world } = this;
    const def = this.#enemy;
    if (def === null) return;
    for (let missing = count - world.enemies.length; missing > 0; missing--) {
      const at = safePoint(config.rules, world.rng, [{ pos: world.player.pos, radius: spawnSafety.enemy }]);
      createEnemy(world, def, at, world.run.plan.scaling, false);
    }
    if (attack === 'none') for (const enemy of world.enemies) enemy.attack.cooldown = Infinity;
  }

  /** The stick of the ship, pushed towards where it should be. */
  #flight(): InputSnapshot {
    const { player, time } = this.world;
    const turn = (time / LAP) * Math.PI * 2;
    const target =
      this.path === 'pointer' ? this.pointer
        : this.path === 'still' ? { x: arena.width / 2, y: arena.height * 0.75 }
          : { x: arena.width * (0.5 + 0.32 * Math.sin(turn)), y: arena.height * (0.68 + 0.18 * Math.cos(turn)) };
    const x = target.x - player.pos.x;
    const y = target.y - player.pos.y;
    const far = Math.hypot(x, y);
    if (far < NEAR) return NO_INPUT;
    // Softer near the goal, so the ship does not swing around it.
    const push = Math.min(1, far / 160) / far;
    return { ...NO_INPUT, moveX: x * push, moveY: y * push };
  }
}
