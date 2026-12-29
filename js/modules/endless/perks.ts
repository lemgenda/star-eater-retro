/**
 * Run perks (design Section 8). After each big boss the player picks one
 * of `choices` perks drawn from `endless.perks.list`. Perks last for the
 * run (continues included) and stack: each pick adds its value again, up
 * to the perk's `maxPicks`; a perk at its cap is no longer offered.
 * Systems read a perk only through `perkBonus`, so a new perk is a data
 * entry plus the one place that uses it.
 */
import type { PerkId, PerkOfferReason } from '../config/endless-schema.ts';
import type { World } from '../world/types.ts';

/** The summed bonus of a perk: its value times how often it was picked (0 if never). */
export function perkBonus(world: World, id: PerkId): number {
  const count = world.run.perks[id] ?? 0;
  if (count === 0) return 0;
  const entry = world.config.endless.perks.list.find((p) => p.id === id);
  return entry === undefined ? 0 : entry.value * count;
}

/**
 * Draw up to `choices` distinct perks below their cap and hold the run
 * until one is chosen. With every perk at its cap there is nothing to
 * offer, and play goes on.
 */
export function offerPerks(world: World, reason: PerkOfferReason): void {
  const pool = world.config.endless.perks.list.filter((p) => (world.run.perks[p.id] ?? 0) < p.maxPicks).map((p) => p.id);
  if (pool.length === 0) return;
  const choices: PerkId[] = [];
  const wanted = Math.min(world.config.endless.perks.choices, pool.length);
  while (choices.length < wanted) {
    const [pick] = pool.splice(world.rng.int(0, pool.length - 1), 1);
    if (pick !== undefined) choices.push(pick);
  }
  world.run.perkOffer = choices;
  world.events.enqueue('perk:offered', { choices, reason });
}

/**
 * Whether the run is at the start of Survival Mode with no perk yet, where
 * `perks.atStart` offers the bonus perk before the first sector plays. Only
 * a finished campaign earns it (`bonusPerk`).
 */
export function awaitsOpeningPerk(world: World): boolean {
  const run = world.run;
  return (
    world.config.endless.perks.atStart &&
    run.bonusPerk &&
    run.mode === 'endless' &&
    run.lemnet === null &&
    run.level === world.config.progression.endless.startLevel &&
    world.flow.phase === 'intro' &&
    run.perkOffer === null &&
    Object.keys(run.perks).length === 0
  );
}

/** Take one of the offered perks; returns false when it was not offered. */
export function choosePerk(world: World, id: PerkId): boolean {
  const offer = world.run.perkOffer;
  if (offer?.includes(id) !== true) return false;
  const count = (world.run.perks[id] ?? 0) + 1;
  world.run.perks[id] = count;
  world.run.perkOffer = null;
  world.events.emit('perk:chosen', { perk: id, count });
  return true;
}
