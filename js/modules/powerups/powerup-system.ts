/**
 * Shield and Ion Pulse state machines (spec Section 8):
 * Locked -> Ready -> Active -> Cooldown -> Ready.
 * Activations are edge triggered with an input buffer.
 */
import { distance, normalize, sub, add, scale, type Vec2 } from '../core/vec2.ts';
import { damageBoss, damageBossBy, damageEnemy } from '../combat/damage.ts';
import { clampToArena } from '../world/arena.ts';
import { grantEnergyStorage } from '../weapons/energy-cell.ts';
import { grantMagazine } from '../weapons/magazine.ts';
import type { TrialPower } from '../config/mini-boss-schema.ts';
import type { GameRules } from '../config/schemas.ts';
import type { PowerUpId } from '../world/events.ts';

import type { PowerState, System, World } from '../world/types.ts';
import { recordUse } from '../mastery/mastery-tracker.ts';
import { ionPulseStats } from './power-stats.ts';

type ShieldStats = GameRules['powerups']['shield']['base'];

export const shieldStats = (world: World): ShieldStats => {
  const s = world.config.rules.powerups.shield;
  return world.run.unlocks.has('extendedPower') ? s.extended : s.base;
};

const setStatus = (world: World, id: PowerUpId, state: PowerState, status: PowerState['status'], remaining: number): void => {
  state.status = status;
  state.remaining = remaining;
  world.events.enqueue('powerup:changed', { id, status });
};

function tick(world: World, id: 'shield' | 'ionPulse', state: PowerState, pressed: boolean, dt: number): boolean {
  if (state.status === 'locked') return false;
  if (pressed) state.buffered = world.config.rules.player.inputBuffer;
  else state.buffered = Math.max(0, state.buffered - dt);
  const stats = id === 'shield' ? shieldStats(world) : ionPulseStats(world);
  switch (state.status) {
    case 'active':
      state.remaining -= dt;
      if (state.remaining <= 0) setStatus(world, id, state, 'cooldown', stats.cooldown);
      return false;
    case 'cooldown':
      state.remaining -= dt;
      if (state.remaining <= 0) setStatus(world, id, state, 'ready', 0);
      return false;
    case 'ready': {
      const playing = world.flow.phase === 'active' || world.flow.phase === 'bossFight';
      if (state.buffered <= 0 || !playing) return false;
      state.buffered = 0;
      const duration = id === 'shield' ? shieldStats(world).duration : ionPulseStats(world).expandTime;
      setStatus(world, id, state, 'active', duration);
      return true;
    }
  }
}

/**
 * Fire a ring. A player pulse counts toward mastery; the secondary pulse
 * (P-13) has `share` of the damage and push, the same radius, and never
 * counts (spec 20.5).
 */
function fireIon(world: World, secondary = false): void {
  const p = world.config.rules.powerups.ionPulse;
  const stats = ionPulseStats(world);
  const share = secondary ? world.config.arsenal.ionPulse.secondary.share : 1;
  world.powers.pulseCounter += 1;
  world.powers.ring = {
    origin: { ...world.player.pos },
    radius: 0,
    maxRadius: stats.radius,
    age: 0,
    pulseId: world.powers.pulseCounter,
    expand: stats.expandTime,
    damage: stats.damage * share,
    push: stats.push * share,
    secondary,
  };
  world.player.glow = p.glow;
  if (!secondary) recordUse(world, 'ionPulses', 1);
  world.events.enqueue('ion:fired', { radius: stats.radius, secondary });
}

/** Count down to a due secondary pulse and fire it. */
function updateSecondary(world: World, dt: number): void {
  const due = world.powers.secondaryIn;
  if (due === null || world.powers.ring !== null) return;
  world.powers.secondaryIn = due - dt;
  if (world.powers.secondaryIn > 0) return;
  world.powers.secondaryIn = null;
  fireIon(world, true);
}

/** Push a regular enemy outward from the ring's centre by `push` pixels. */
function pushEnemy(world: World, enemy: World['enemies'][number], center: Vec2, push: number): void {
  if (push <= 0) return;
  const dir = normalize(sub(enemy.pos, center));
  enemy.pos = clampToArena(world.config.rules, add(enemy.pos, scale(dir, push)), enemy.def.size / 2).pos;
}

function updateRing(world: World, dt: number): void {
  const ring = world.powers.ring;
  if (ring === null) return;
  ring.age += dt;
  ring.radius = ring.maxRadius * Math.min(1, ring.age / ring.expand);
  const center = ring.origin;
  const damage = ring.damage;
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.spawning > 0 || enemy.lastPulse === ring.pulseId) continue;
    if (distance(enemy.pos, center) <= ring.radius + enemy.def.size / 2) {
      enemy.lastPulse = ring.pulseId;
      damageEnemy(world, enemy, damage, 'ionPulse');
      pushEnemy(world, enemy, center, ring.push);
    }
  }
  for (const proj of world.projectiles) {
    if (!proj.dead && distance(proj.pos, center) <= ring.radius + proj.radius) proj.dead = true;
  }
  for (const boss of world.bosses) {
    if (boss.dead) continue;
    const reach = ring.radius + boss.def.size / 2;
    if (distance(boss.pos, center) <= reach) {
      if (boss.lastPulse !== ring.pulseId) {
        boss.lastPulse = ring.pulseId;
        // Endless bosses take the grown pulse damage (design 4.3); campaign bosses take fixed hits.
        if (world.run.mode === 'endless') damageBossBy(world, boss, damage);
        else damageBoss(world, boss, 'ionPulse');
      }
      const dir = normalize(sub(boss.pos, center));
      const pushed = add(center, scale(dir.x === 0 && dir.y === 0 ? { x: 0, y: -1 } : dir, reach + 1));
      boss.pos = clampToArena(world.config.rules, pushed, boss.def.size / 2).pos;
    }
  }
  if (ring.age < ring.expand) return;
  world.powers.ring = null;
  if (!ring.secondary && ionPulseStats(world).secondary) world.powers.secondaryIn = world.config.arsenal.ionPulse.secondary.delay;
}

export const powerupSystem: System = {
  id: 'powerups',
  update(world, dt) {
    const input = world.input;
    tick(world, 'shield', world.powers.shield, input.shieldPressed, dt);
    if (tick(world, 'ionPulse', world.powers.ionPulse, input.ionPressed, dt)) fireIon(world);
    // Tick an already-scheduled echo before updateRing can schedule a new
    // one. This preserves the full configured delay after the primary fades.
    updateSecondary(world, dt);
    updateRing(world, dt);
    if (world.player.starPower > 0 && world.player.starPower <= dt) {
      world.events.enqueue('powerup:changed', { id: 'starPower', status: 'ready' });
    }
  },
};

/** Grant a boss reward (spec 8.2); no-op for rewards already held. */
export function grantReward(world: World, reward: Parameters<World['run']['unlocks']['add']>[0]): void {
  if (world.run.unlocks.has(reward)) return;
  world.run.unlocks.add(reward);
  if (reward === 'shield') setStatus(world, 'shield', world.powers.shield, 'ready', 0);
  if (reward === 'ionPulse') setStatus(world, 'ionPulse', world.powers.ionPulse, 'ready', 0);
  if (reward === 'radar') world.events.enqueue('powerup:changed', { id: 'radar', status: 'passive' });
  if (reward === 'ammoStorage') grantMagazine(world);
  if (reward === 'energyStorage') grantEnergyStorage(world);
  world.events.enqueue('powerup:unlocked', { id: reward });
}

/** Give a power for one level: ready at once, and not a reward of the run. */
export function lendPower(world: World, power: TrialPower): void {
  world.run.unlocks.add(power);
  if (power !== 'extendedPower') setStatus(world, power, world.powers[power], 'ready', 0);
}

export function takeBackPower(world: World, power: TrialPower): void {
  world.run.unlocks.delete(power);
  if (power !== 'extendedPower') setStatus(world, power, world.powers[power], 'locked', 0);
}
