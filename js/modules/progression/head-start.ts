/**
 * What a beaten mini boss gives: the next level starts with it (spec 11.6).
 * It belongs to the level, so a run loaded at its start has it as well.
 */
import type { HeadStart, TrialPower } from '../config/mini-boss-schema.ts';
import type { CollectableKind } from '../config/schemas.ts';
import { followsPlayer } from '../endless/follows-player.ts';
import { isSurvivalMiniLevel, survivalReward } from '../endless/mini-boss-levels.ts';
import { lendPower, takeBackPower } from '../powerups/powerup-system.ts';
import { addBullets, equipBlaster } from '../weapons/magazine.ts';
import type { World } from '../world/types.ts';
import { campaignMiniBoss } from './level-planner.ts';

function lend(world: World, power: TrialPower): void {
  if (world.run.unlocks.has(power)) return;
  world.run.trial = power;
  lendPower(world, power);
}

/** A level begins: a power that was only lent goes back. */
export function endHeadStart(world: World): void {
  world.run.gifts = [];
  const { trial } = world.run;
  if (trial === null) return;
  world.run.trial = null;
  takeBackPower(world, trial);
}

/** What the mini bosses of `level` give the next one; null when the level has none. */
export function headStartAfter(world: World, level: number): HeadStart | null {
  const { config } = world;
  if (world.run.mode === 'campaign') return campaignMiniBoss(config, level)?.rewards ?? null;
  return followsPlayer(world) && isSurvivalMiniLevel(config, level) ? survivalReward(config, level) : null;
}

/** Play begins on a level that follows a mini boss. */
export function giveHeadStart(world: World): void {
  const { run } = world;
  const rewards = headStartAfter(world, run.level - 1);
  if (rewards === null) return;
  for (const reward of rewards) {
    switch (reward.kind) {
      case 'starPower':
        world.player.starPower = Math.max(world.player.starPower, reward.seconds);
        world.events.enqueue('powerup:changed', { id: 'starPower', status: 'active' });
        break;
      case 'item':
        run.gifts.push({ kind: reward.item, in: reward.after });
        break;
      case 'trial':
        lend(world, reward.power);
        break;
      case 'fullMagazine':
        if (run.arsenal.blaster) addBullets(world, run.arsenal.capacity);
        else equipBlaster(world);
        break;
    }
  }
  world.events.enqueue('headStart:given', { rewards });
}

/** Advance by `dt` seconds of play; `spawn` places a gift that is due and not already on the field. */
export function updateGifts(world: World, dt: number, spawn: (kind: CollectableKind) => void): void {
  const { run } = world;
  if (run.gifts.length === 0) return;
  for (const gift of run.gifts) gift.in -= dt;
  const due = run.gifts.find((gift) => gift.in <= 0 && !world.collectables.some((c) => !c.dead && c.kind === gift.kind));
  if (due === undefined) return;
  run.gifts = run.gifts.filter((gift) => gift !== due);
  spawn(due.kind);
}
