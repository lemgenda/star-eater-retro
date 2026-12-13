/** Level flow (spec 11.4), victory, game over and Endless checkpoints (13.1). */
import { bossDef } from '../config/game-config.ts';
import { createBoss } from '../bosses/boss-system.ts';
import { spawnCollectable } from '../collectables/collectable-effects.ts';
import { resetSpawners, sweepCollectables } from '../collectables/collectable-system.ts';
import { freeEnemyResources, queuePopulation } from '../enemies/director.ts';
import { REWARD_IDS, type CollectableKind } from '../config/schemas.ts';
import { canRepairHull } from '../combat/health-pool.ts';
import { grantReward } from '../powerups/powerup-system.ts';
import { sectorCleared } from '../endless/sector-flow.ts';
import { awaitsOpeningPerk, offerPerks } from '../endless/perks.ts';
import { restoreStoredEnergy } from '../weapons/energy-cell.ts';
import { resetBeam } from '../weapons/nose-beam.ts';
import { fitComponents } from '../endless/components.ts';
import { fitHull } from '../endless/survival.ts';
import { equipBlaster, restoreStoredMagazine } from '../weapons/magazine.ts';
import { clearArena, newPower, newSpawnTable } from '../world/world.ts';
import type { CollectableState, FlowPhase, System, World } from '../world/types.ts';
import { campaignEnd, isMiniBossLevel, planLevel } from './level-planner.ts';
import { addScore, levelClearBonus, updateCombo } from './scoring.ts';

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
  const lf = world.config.rules.levelFlow;
  clearArena(world);
  resetSpawners(world);
  run.progress = 0;
  run.sectorTime = 0;
  run.hitThisLevel = false;
  run.purpleThisLevel = 0;
  run.levelKillPoints = 0;
  const boss = run.plan.kind !== 'normal';
  if (boss) {
    const ids = run.plan.bosses;
    ids.forEach((id, i) => createBoss(world, bossDef(world.config, id), run.plan.kind === 'endlessBoss', i, ids.length));
    for (const b of world.bosses) world.events.enqueue('boss:intro', { boss: b.def.id, mini: b.mini });
    setPhase(world, 'bossIntro', lf.bossIntro);
  } else {
    queuePopulation(world);
    setPhase(world, 'intro', lf.intro);
  }
  world.player.invulnerable = Math.max(world.player.invulnerable, world.flow.timer);
  world.events.enqueue('level:started', { level: run.level, isBoss: boss });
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
  const wasMiniBoss = run.mode === 'endless' && isMiniBossLevel(world.config, run.level);
  run.level += 1;
  run.maxLevel = Math.max(run.maxLevel, run.level);
  run.plan = planLevel(world.config, run.level, world.rng);
  if (wasMiniBoss) {
    setCheckpoint(world);
    // A beaten mini-boss earns a run perk; the session holds play until one is chosen.
    offerPerks(world, 'miniBoss');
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
  run.plan = planLevel(world.config, level, world.rng);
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
  world.run.level = campaignEnd(world.config) + 1;
  world.run.maxLevel = Math.max(world.run.maxLevel, world.run.level);
  world.run.plan = planLevel(world.config, world.run.level, world.rng);
  setCheckpoint(world);
  startLevel(world);
}

export const canContinue = (world: World): boolean => world.run.mode === 'endless' && world.run.checkpoint !== null;

/** Restart at the last checkpoint with fresh lives and that score. */
export function continueFromCheckpoint(world: World): void {
  const cp = world.run.checkpoint;
  if (cp === null || world.run.mode !== 'endless') throw new Error('No Endless checkpoint to continue from');
  const run = world.run;
  run.continues += 1;
  run.score = cp.score;
  run.combo = 0;
  run.comboTimer = 0;
  run.level = cp.level;
  run.plan = planLevel(world.config, cp.level, world.rng);
  const p = world.player;
  fitHull(world);
  restoreStoredEnergy(world);
  resetBeam(run.arsenal.beam);
  p.starPower = 0;
  p.invulnerable = 0;
  p.pos = { x: world.config.rules.arena.width / 2, y: world.config.rules.arena.height / 2 };
  p.prev = { ...p.pos };
  p.vel = { x: 0, y: 0 };
  world.powers.shield = newPower(run.unlocks.has('shield'));
  world.powers.ionPulse = newPower(run.unlocks.has('ionPulse'));
  world.events.enqueue('score:changed', { score: run.score, delta: 0 });
  startLevel(world);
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
  dissolveEnemies(world);
  sweepCollectables(world);
  removeCollectables(world, () => true);
  addScore(world, bonus);
  world.events.enqueue('level:cleared', { level: run.level, bonus, noHit });
  setPhase(world, 'clear', world.config.rules.levelFlow.clear);
}

function defeatBosses(world: World): void {
  const run = world.run;
  const share = world.config.rules.scoring.bossNoHitShare;
  dissolveEnemies(world);
  removeCollectables(world, (c) => c.kind === 'azureBomb');
  let dropAt = { x: world.config.rules.arena.width / 2, y: world.config.rules.arena.height / 2 };
  for (const boss of world.bosses) {
    const score = boss.def.score + (run.hitThisLevel ? 0 : Math.round(boss.def.score * share));
    addScore(world, score);
    const reward = boss.mini ? null : boss.def.reward;
    if (reward !== null) {
      grantReward(world, reward);
      if (boss.def.bonusReward !== undefined) grantReward(world, boss.def.bonusReward);
      run.bossesDefeated += 1;
    }
    dropAt = boss.pos;
    world.events.enqueue('boss:defeated', { boss: boss.def.id, reward, score, pos: { ...boss.pos }, size: boss.def.size });
  }
  // A reward drop, not a spawn-table appearance: the table's clock runs on.
  spawnCollectable(world, bossDrop(world), dropAt, { resetsClock: false });
  setPhase(world, 'bossDefeat', world.config.rules.levelFlow.bossDefeat);
}

/** Campaign: the Gold Star goal. Endless: the sector quota or its survival fallback. */
function levelGoalReached(world: World): boolean {
  return world.run.mode === 'endless' ? sectorCleared(world) : world.run.progress >= world.config.rules.levelFlow.goal;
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
    world.freeze = Math.max(0, world.freeze - dt);
    world.bossSlow = Math.max(0, world.bossSlow - dt);
    // The combo window runs only in play: a level change never breaks a chain.
    if (world.flow.phase === 'active' || world.flow.phase === 'bossFight') updateCombo(world, dt);
    world.flow.timer -= dt;
    if (world.flow.timer > 0) return;
    switch (world.flow.phase) {
      case 'intro':
        setPhase(world, 'active', Infinity);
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
    if (world.flow.phase === 'active' && levelGoalReached(world)) {
      clearLevel(world);
      return;
    }
    if (world.flow.phase === 'bossFight' && world.bosses.length > 0 && world.bosses.every((b) => b.dead || b.hp <= 0)) {
      defeatBosses(world);
    }
  },
};
