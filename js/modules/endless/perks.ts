/**
 * Run perks (design Section 8). After each mini-boss the player picks one
 * of `choices` perks drawn from `endless.perks.list`. Perks last for the
 * run (continues included) and stack: each pick adds its value again.
 * Systems read a perk only through `perkBonus`, so a new perk is a data
 * entry plus the one place that uses it.
 */
import type { PerkId } from '../config/endless-schema.ts';
import type { World } from '../world/types.ts';

/** The summed bonus of a perk: its value times how often it was picked (0 if never). */
export function perkBonus(world: World, id: PerkId): number {
  const count = world.run.perks[id] ?? 0;
  if (count === 0) return 0;
  const entry = world.config.endless.perks.list.find((p) => p.id === id);
  return entry === undefined ? 0 : entry.value * count;
}

/** Draw `choices` distinct perks and hold the run until one is chosen. */
export function offerPerks(world: World): void {
  const pool = world.config.endless.perks.list.map((p) => p.id);
  const choices: PerkId[] = [];
  const wanted = Math.min(world.config.endless.perks.choices, pool.length);
  while (choices.length < wanted) {
    const [pick] = pool.splice(world.rng.int(0, pool.length - 1), 1);
    if (pick !== undefined) choices.push(pick);
  }
  world.run.perkOffer = choices;
  world.events.enqueue('perk:offered', { choices });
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
