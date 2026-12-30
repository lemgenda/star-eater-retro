/**
 * Enemy attack state machine (spec 9.2):
 * Idle -> Windup (telegraph) -> Active -> Recover -> Idle.
 * Tokens come from the director; a token is required to leave Idle.
 */
import type { BeamAttack, BurstAttack, RamAttack } from '../config/schemas.ts';
import { DEG, turnToward } from '../core/math.ts';
import { distance } from '../core/vec2.ts';
import { spawnBeam, spawnProjectile } from '../combat/spawn.ts';
import type { EnemyState, World } from '../world/types.ts';
import { aimAngle } from './aim.ts';
import { acquireToken, releaseToken } from './director.ts';

const RECOVER_TIME = 0.4;
const BEAM_AIM_SPEED = 1500;

function burstOf(enemy: EnemyState): BurstAttack | null {
  const a = enemy.def.attack;
  return a.kind === 'burst' ? a : a.kind === 'dual' ? a.burst : null;
}

function beamOf(enemy: EnemyState): BeamAttack | null {
  const a = enemy.def.attack;
  return a.kind === 'beam' ? a : a.kind === 'dual' ? a.beam : null;
}

const ramOf = (enemy: EnemyState): RamAttack | null =>
  enemy.def.attack.kind === 'ram' ? enemy.def.attack : null;

function attackRange(enemy: EnemyState): number {
  const ram = ramOf(enemy);
  if (ram !== null) return ram.chargeDistance * 1.2;
  return burstOf(enemy)?.range ?? beamOf(enemy)?.length ?? 400;
}

function windupTime(enemy: EnemyState): number {
  switch (enemy.attack.chosen) {
    case 'ram':
      return ramOf(enemy)?.windup ?? 0.5;
    case 'burst':
      return burstOf(enemy)?.windup ?? 0.5;
    case 'beam':
      return beamOf(enemy)?.telegraph ?? 0.5;
  }
}

function aimSpeed(enemy: EnemyState): number {
  switch (enemy.attack.chosen) {
    case 'ram':
      return ramOf(enemy)?.chargeSpeed ?? 300;
    case 'burst':
      return burstOf(enemy)?.projectileSpeed ?? 300;
    case 'beam':
      return BEAM_AIM_SPEED;
  }
}

function computeAim(world: World, enemy: EnemyState): number {
  return aimAngle(enemy.def.aim, enemy.pos, world.player.pos, world.player.vel, aimSpeed(enemy));
}

function startWindup(world: World, enemy: EnemyState): void {
  const atk = enemy.attack;
  const def = enemy.def.attack;
  if (def.kind === 'dual') atk.chosen = world.rng.chance(def.burstWeight) ? 'burst' : 'beam';
  atk.phase = 'windup';
  atk.timer = windupTime(enemy);
  atk.aim = computeAim(world, enemy);
  if (atk.chosen === 'beam') {
    const beam = beamOf(enemy);
    if (beam !== null) {
      const start = atk.aim - (beam.sweepDeg * DEG) / 2;
      const b = spawnBeam(world, {
        kind: 'enemy',
        owner: enemy.id,
        ownerIsBoss: false,
        skin: enemy.def.sprite,
        origin: enemy.pos,
        angle: beam.sweepDeg > 0 ? start : atk.aim,
        length: beam.length,
        width: beam.width,
        hitWidth: beam.hitWidth,
        telegraph: beam.telegraph,
        active: beam.active,
        trackRate: beam.trackDegPerSec * DEG,
        sweep: beam.sweepDeg * DEG,
      });
      atk.beamId = b.id;
    }
  }
  world.events.enqueue('enemy:attackStarted', { id: enemy.id, kind: atk.chosen });
}

function fireBurst(world: World, enemy: EnemyState): void {
  const burst = burstOf(enemy);
  if (burst === null) return;
  const aim = computeAim(world, enemy);
  const spread = burst.spreadDeg * DEG;
  for (let i = 0; i < burst.shots; i++) {
    const offset = burst.shots === 1 ? 0 : -spread / 2 + (spread * i) / (burst.shots - 1);
    spawnProjectile(world, {
      kind: 'burst',
      pos: enemy.pos,
      angle: aim + offset,
      speed: burst.projectileSpeed,
      fromBoss: false,
      skin: enemy.def.sprite,
      life: burst.range / burst.projectileSpeed,
    });
  }
}

function enterActive(world: World, enemy: EnemyState): void {
  const atk = enemy.attack;
  atk.phase = 'active';
  atk.travelled = 0;
  switch (atk.chosen) {
    case 'ram':
      atk.aim = computeAim(world, enemy);
      atk.timer = Infinity;
      break;
    case 'burst':
      fireBurst(world, enemy);
      atk.timer = 0;
      break;
    case 'beam':
      atk.timer = beamOf(enemy)?.active ?? 1;
      break;
  }
}

function enterRecover(world: World, enemy: EnemyState): void {
  const atk = enemy.attack;
  atk.phase = 'recover';
  atk.timer = RECOVER_TIME;
  atk.beamId = null;
  releaseToken(world, enemy);
}

/** Cancel an attack in progress (freeze, shield knockback). */
export function cancelAttack(world: World, enemy: EnemyState): void {
  const atk = enemy.attack;
  if (atk.beamId !== null) {
    const beam = world.beams.find((b) => b.id === atk.beamId);
    if (beam !== undefined) beam.dead = true;
  }
  if (atk.phase === 'windup' || atk.phase === 'active') enterRecover(world, enemy);
}

/** Returns true while the attack controls the enemy's movement. */
export function updateAttack(world: World, enemy: EnemyState, dt: number): boolean {
  const atk = enemy.attack;
  switch (atk.phase) {
    case 'idle': {
      atk.cooldown -= dt;
      if (atk.cooldown > 0 || enemy.order?.hold === true) return false;
      if (distance(enemy.pos, world.player.pos) > attackRange(enemy)) return false;
      atk.tokenWait -= dt;
      if (atk.tokenWait > 0) return false;
      if (!acquireToken(world, enemy)) {
        atk.tokenWait = world.config.rules.director.tokenRecheck;
        return false;
      }
      startWindup(world, enemy);
      return true;
    }
    case 'windup':
      atk.timer -= dt;
      if (atk.timer <= 0) enterActive(world, enemy);
      return true;
    case 'active': {
      if (atk.chosen === 'ram') {
        const ram = ramOf(enemy);
        if (ram === null) {
          enterRecover(world, enemy);
          return true;
        }
        const desired = computeAim(world, enemy);
        atk.aim = turnToward(atk.aim, desired, ram.steerDegPerSec * DEG * dt);
        const speed = ram.chargeSpeed * enemy.speedScale;
        enemy.vel = { x: Math.cos(atk.aim) * speed, y: Math.sin(atk.aim) * speed };
        atk.travelled += speed * dt;
        if (atk.travelled >= ram.chargeDistance) enterRecover(world, enemy);
        return true;
      }
      atk.timer -= dt;
      if (atk.timer <= 0) enterRecover(world, enemy);
      return true;
    }
    case 'recover':
      atk.timer -= dt;
      if (atk.timer <= 0) {
        atk.phase = 'idle';
        atk.cooldown = enemy.def.attack.cooldown * enemy.cooldownScale;
      }
      return true;
  }
}
