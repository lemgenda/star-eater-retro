/**
 * Shield and Ion Pulse state machines (spec Section 8):
 * Locked -> Ready -> Active -> Cooldown -> Ready.
 * Activations are edge triggered with an input buffer.
 */
import { distance, normalize, sub, add, scale } from '../core/vec2.ts';
import { damageBoss, damageBossBy, damageEnemy } from '../combat/damage.ts';
import { clampToArena } from '../world/arena.ts';
import { grantEnergyStorage } from '../weapons/energy-cell.ts';
import { grantMagazine } from '../weapons/magazine.ts';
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
      const duration = id === 'shield' ? shieldStats(world).duration : world.config.rules.powerups.ionPulse.expandTime;
      setStatus(world, id, state, 'active', duration);
      return true;
    }
  }
}

function fireIon(world: World): void {
  const p = world.config.rules.powerups.ionPulse;
  world.powers.pulseCounter += 1;
  const radius = ionPulseStats(world).radius;
  world.powers.ring = { radius: 0, maxRadius: radius, age: 0, pulseId: world.powers.pulseCounter };
  world.player.glow = p.glow;
  recordUse(world, 'ionPulses', 1);
  world.events.enqueue('ion:fired', { radius });
}

function updateRing(world: World, dt: number): void {
  const ring = world.powers.ring;
  if (ring === null) return;
  const expand = world.config.rules.powerups.ionPulse.expandTime;
  ring.age += dt;
  ring.radius = ring.maxRadius * Math.min(1, ring.age / expand);
  const center = world.player.pos;
  const damage = ionPulseStats(world).damage;
  for (const enemy of world.enemies) {
    if (enemy.dead || enemy.spawning > 0 || enemy.lastPulse === ring.pulseId) continue;
    if (distance(enemy.pos, center) <= ring.radius + enemy.def.size / 2) {
      enemy.lastPulse = ring.pulseId;
      damageEnemy(world, enemy, damage, 'ionPulse');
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
  if (ring.age >= expand) world.powers.ring = null;
}

export const powerupSystem: System = {
  id: 'powerups',
  update(world, dt) {
    const input = world.input;
    tick(world, 'shield', world.powers.shield, input.shieldPressed, dt);
    if (tick(world, 'ionPulse', world.powers.ionPulse, input.ionPressed, dt)) fireIon(world);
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
