/** Level flow (spec 11.4), victory, game over and Endless checkpoints (13.1). */
import { bossDef } from '../config/game-config.ts';
import { markTarget } from '../bosses/boss-target.ts';
import { createBoss } from '../bosses/boss-system.ts';
import { createMiniBosses } from '../bosses/mini-boss.ts';
import { spawnCollectable } from '../collectables/collectable-effects.ts';
import { resetSpawners, sweepCollectables } from '../collectables/collectable-system.ts';
import { freeEnemyResources, queuePopulation } from '../enemies/director.ts';
import { REWARD_IDS, type CollectableKind } from '../config/schemas.ts';
import { canRepairHull, isDestroyed } from '../combat/health-pool.ts';
import { grantReward } from '../powerups/powerup-system.ts';
import { planFor } from '../endless/adaptive-level.ts';
import { missionChoice } from '../endless/missions.ts';
import { missionCleared } from '../endless/mission-flow.ts';
import { awaitsOpeningPerk, offerPerks } from '../endless/perks.ts';
import { recordLevel } from '../endless/pilot-score.ts';
import { restoreStoredEnergy } from '../weapons/energy-cell.ts';
import { resetBeam } from '../weapons/nose-beam.ts';
import { fitComponents } from '../endless/components.ts';
import { fitHull } from '../endless/survival.ts';
import { equipBlaster, restoreStoredMagazine } from '../weapons/magazine.ts';
import type { Vec2 } from '../core/vec2.ts';
import { clearArena, newPower, newSpawnTable } from '../world/world.ts';
import type { BossState, CollectableState, FlowPhase, System, World } from '../world/types.ts';
import { phaseSeconds } from '../lemnet/cards.ts';
import { campaignEnd, isEndlessBossLevel } from './level-planner.ts';
import { endHeadStart, giveHeadStart } from './head-start.ts';
import { addScore, levelClearBonus, paid, updateCombo } from './scoring.ts';
import { inPlay } from '../world/in-play.ts';

const PLAY_PHASES: ReadonlySet<FlowPhase> = new Set(['intro', 'active', 'clear', 'bossIntro', 'bossFight', 'bossDefeat']);

export const isRunning = (world: World): boolean => PLAY_PHASES.has(world.flow.phase);

function setPhase(world: World, phase: FlowPhase, timer: number): void {
  world.flow.phase = phase;
  world.flow.timer = timer;
  world.events.enqueue('flow:phase', { phase, level: world.run.level });
}

/** Reset level state and enter the intro (or boss intro). */
export function startLevel(world: World): void {
  const run = world.run;
  clearArena(world);
  endHeadStart(world);
  resetSpawners(world);
  run.progress = 0;
  run.sectorTime = 0;
  run.reinforcements = 0;
  run.recharge = 0;
  run.hitThisLevel = false;
  run.purpleThisLevel = 0;
  run.levelKillPoints = 0;
  const boss = run.plan.kind !== 'normal';
  if (boss) {
    const ids = run.plan.bosses;
    if (run.plan.kind === 'miniBoss') createMiniBosses(world);
    else ids.forEach((id, i) => createBoss(world, bossDef(world.config, id), run.plan.kind === 'endlessBoss', i, ids.length));
    markTarget(world);
    for (const b of world.bosses) world.events.enqueue('boss:intro', { boss: b.def.id, mini: b.mini, skill: b.skill });
    queuePopulation(world);
    setPhase(world, 'bossIntro', phaseSeconds(world, 'bossIntro'));
  } else {
    queuePopulation(world);
    setPhase(world, 'intro', phaseSeconds(world, 'intro'));
  }
  world.player.invulnerable = Math.max(world.player.invulnerable, world.flow.timer);
  world.events.enqueue('level:started', { level: run.level, isBoss: boss, mission: run.plan.mission });
}

/**
 * What a defeated boss leaves: a Red Rocket in the campaign. Endless Mode
 * has no lives, so a Welding Set while the hull is damaged, otherwise a
 * Bullet Pack (design 9).
 */
function bossDrop(world: World): CollectableKind {
  if (world.run.mode === 'campaign') return 'redRocket';
  const health = world.player.health;
  return health !== null && canRepairHull(health) ? 'weldingSet' : 'bulletPack';
}

function setCheckpoint(world: World): void {
  world.run.checkpoint = { level: world.run.level, score: world.run.score };
  world.events.enqueue('checkpoint:reached', { level: world.run.level, score: world.run.score });
}

export function advanceLevel(world: World): void {
  const run = world.run;
  const wasBossLevel = run.mode === 'endless' && run.lemnet === null && isEndlessBossLevel(world.config, run.level);
  run.level += 1;
  run.maxLevel = Math.max(run.maxLevel, run.level);
  run.plan = planFor(world, run.level, { avoid: run.plan.mission?.id });
  if (wasBossLevel) {
    setCheckpoint(world);
    // A beaten big boss earns a run perk; the session holds play until one is chosen.
    offerPerks(world, 'boss');
  }
  startLevel(world);
}

/** Highest level an Endless warp test run may jump to. */
export const ENDLESS_JUMP_SPAN = 900;

/**
 * Admin warp (accounts design Section 5): only in a warp practice run, to
 * the start of a campaign level or an Endless level.
 * Returns false and changes nothing when the jump is not allowed.
 */
export function jumpToLevel(world: World, level: number): boolean {
  if (world.options.warp !== true || !isRunning(world)) return false;
  const endlessStart = world.config.progression.endless.startLevel;
  const [min, max] = world.run.mode === 'campaign' ? [1, campaignEnd(world.config)] : [endlessStart, endlessStart + ENDLESS_JUMP_SPAN];
  if (!Number.isInteger(level) || level < min || level > max) return false;
  const run = world.run;
  run.level = level;
  run.maxLevel = Math.max(run.maxLevel, level);
  run.plan = planFor(world, level, { avoid: run.plan.mission?.id });
  startLevel(world);
  return true;
}

/** Victory -> Endless (spec 13): all power-ups, level 76 checkpoint. */
export function enterEndless(world: World): void {
  for (const reward of REWARD_IDS) grantReward(world, reward);
  if (!world.run.arsenal.blaster) equipBlaster(world);
  restoreStoredMagazine(world);
  restoreStoredEnergy(world);
  fitHull(world);
  fitComponents(world);
  world.run.arsenal.bullets = world.run.arsenal.capacity;
  world.run.arsenal.energy = world.run.arsenal.energyCapacity;
  world.run.spawnTable = newSpawnTable(world.config, 'endless');
  world.run.mode = 'endless';
  world.run.bonusPerk = true;
  world.run.level = campaignEnd(world.config) + 1;
  world.run.maxLevel = Math.max(world.run.maxLevel, world.run.level);
  world.run.plan = planFor(world, world.run.level);
  setCheckpoint(world);
  startLevel(world);
}

export const canContinue = (world: World): boolean => world.run.mode === 'endless' && world.run.santa === null && world.run.lemnet === null && world.run.checkpoint !== null;

/** Restart at the last checkpoint with a whole, fully loaded ship and that score. */
export function continueFromCheckpoint(world: World): void {
  const cp = world.run.checkpoint;
  if (cp === null || world.run.mode !== 'endless') throw new Error('No Endless checkpoint to continue from');
  const run = world.run;
  run.continues += 1;
  run.score = cp.score;
  run.combo = 0;
  run.comboTimer = 0;
  // The lost level counts for the form, so that the next try is planned with it.
  recordLevel(world);
  run.level = cp.level;
  run.plan = planFor(world, cp.level, { avoid: run.plan.mission?.id });
  fitHull(world);
  restoreStoredMagazine(world);
  restoreStoredEnergy(world);
  world.events.enqueue('score:changed', { score: run.score, delta: 0 });
  restartLevel(world);
}

/** Start the current level over with a clean ship: nothing active, in the middle of the arena. */
function restartLevel(world: World): void {
  const run = world.run;
  const p = world.player;
  resetBeam(run.arsenal.beam);
  p.starPower = 0;
  p.invulnerable = 0;
  p.pos = { x: world.config.rules.arena.width / 2, y: world.config.rules.arena.height / 2 };
  p.prev = { ...p.pos };
  p.vel = { x: 0, y: 0 };
  world.powers.shield = newPower(run.unlocks.has('shield'));
  world.powers.ionPulse = newPower(run.unlocks.has('ionPulse'));
  startLevel(world);
}

/** Santa Adventure: a life is gone, and the level it was lost on begins again with a whole ship. */
function retryLevel(world: World): void {
  const run = world.run;
  const pool = world.player.health;
  if (pool === null) return;
  pool.hull = pool.hullMax;
  pool.shield = pool.shieldMax;
  run.arsenal.energy = run.arsenal.energyCapacity;
  run.plan = planFor(world, run.level, { keep: missionChoice(run.plan.mission) });
  restartLevel(world);
}

function dissolveEnemies(world: World): void {
  for (const enemy of world.enemies) {
    freeEnemyResources(world, enemy);
    enemy.dead = true;
  }
  world.director.queue.length = 0;
  for (const p of world.projectiles) p.dead = true;
  for (const b of world.beams) b.dead = true;
  for (const h of world.hazards) h.dead = true;
}

/** Take the matching live collectables off the field uncollected, and say so. */
function removeCollectables(world: World, which: (item: CollectableState) => boolean): void {
  for (const item of world.collectables) {
    if (item.dead || !which(item)) continue;
    item.dead = true;
    world.events.enqueue('collectable:removed', { kind: item.kind });
  }
}

function clearLevel(world: World): void {
  const run = world.run;
  const noHit = !run.hitThisLevel;
  const bonus = levelClearBonus(world, run.level, noHit);
  recordLevel(world);
  dissolveEnemies(world);
  sweepCollectables(world);
  removeCollectables(world, () => true);
  addScore(world, bonus);
  world.events.enqueue('level:cleared', { level: run.level, bonus, noHit });
  setPhase(world, 'clear', phaseSeconds(world, 'clear'));
}

/** Give a beaten boss's score and reward at once, whether or not others fight on. */
function awardBoss(world: World, boss: BossState): void {
  const run = world.run;
  boss.defeated = true;
  const share = world.config.rules.scoring.bossNoHitShare;
  const score = paid(world, boss.def.score + (run.hitThisLevel ? 0 : Math.round(boss.def.score * share)));
  addScore(world, score);
  const reward = boss.mini ? null : boss.def.reward;
  if (reward !== null) {
    grantReward(world, reward);
    if (boss.def.bonusReward !== undefined) grantReward(world, boss.def.bonusReward);
    run.bossesDefeated += 1;
  }
  const last = world.bosses.every((b) => b.defeated);
  world.events.enqueue('boss:defeated', { boss: boss.def.id, skill: boss.skill, reward, score, pos: { ...boss.pos }, size: boss.def.size, last });
}

/** Clear the level after its last boss, which fell at `at`. */
function clearBossLevel(world: World, at: Vec2): void {
  recordLevel(world);
  dissolveEnemies(world);
  removeCollectables(world, (c) => c.kind === 'azureBomb');
  // A reward drop, not a spawn-table appearance: the table's clock runs on. A mini boss of the campaign rewards the next level only.
  if (world.run.plan.kind !== 'miniBoss' || world.run.mode === 'endless') spawnCollectable(world, bossDrop(world), at, { resetsClock: false });
  setPhase(world, 'bossDefeat', phaseSeconds(world, 'bossDefeat'));
}

/** Campaign: the Gold Star goal. Endless: the level's mission. */
function levelGoalReached(world: World): boolean {
  return world.run.mode === 'endless' ? missionCleared(world) : world.run.progress >= world.config.rules.levelFlow.goal;
}

function gameOver(world: World): void {
  const run = world.run;
  setPhase(world, 'gameOver', 0);
  world.events.enqueue('player:died', { score: run.score, level: run.level });
  world.events.enqueue('game:over', { score: run.bestScore, level: run.level, canContinue: canContinue(world) });
}

/** Phase timers; runs first in the tick. */
export const levelFlowSystem: System = {
  id: 'level-flow',
  update(world, dt) {
    if (!isRunning(world)) return;
    // The first Endless sector opens with a perk choice; the session holds play until one is chosen.
    if (awaitsOpeningPerk(world)) offerPerks(world, 'endlessStart');
    world.run.playTime += dt;
    // The combo window runs only in play: a level change never breaks a chain.
    if (inPlay(world)) updateCombo(world, dt);
    world.flow.timer -= dt;
    if (world.flow.timer > 0) return;
    switch (world.flow.phase) {
      case 'intro':
        setPhase(world, 'active', Infinity);
        giveHeadStart(world);
        break;
      case 'bossIntro':
        setPhase(world, 'bossFight', Infinity);
        break;
      case 'clear':
        advanceLevel(world);
        break;
      case 'bossDefeat':
        // The boss's drop and any other pickup left on the field are not lost.
        sweepCollectables(world);
        if (world.run.mode === 'campaign' && world.run.level >= campaignEnd(world.config)) {
          setPhase(world, 'victory', 0);
          world.events.enqueue('game:victory', { score: world.run.score });
        } else {
          advanceLevel(world);
        }
        break;
      case 'active':
      case 'bossFight':
        world.flow.timer = Infinity;
        break;
      case 'gameOver':
      case 'victory':
        break;
    }
  },
};

/** Goal, boss defeat and game over checks; runs after collisions. */
export const progressionSystem: System = {
  id: 'progression',
  update(world) {
    if (!isRunning(world)) return;
    if (world.player.lives <= 0) {
      gameOver(world);
      return;
    }
    if (world.run.santa !== null && world.player.health !== null && isDestroyed(world.player.health)) {
      retryLevel(world);
      return;
    }
    if (world.flow.phase === 'active' && levelGoalReached(world)) {
      clearLevel(world);
      return;
    }
    if (world.flow.phase !== 'bossFight') return;
    const beaten = world.bosses.filter((b) => !b.defeated && b.hp <= 0);
    for (const boss of beaten) awardBoss(world, boss);
    const last = beaten.at(-1);
    if (last !== undefined && world.bosses.every((b) => b.defeated)) clearBossLevel(world, last.pos);
  },
};
