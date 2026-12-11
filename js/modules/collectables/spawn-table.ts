/**
 * Timed spawn table for Green Stars, Blue Stars and Red Rockets on normal
 * levels. Every `spawnTime` seconds of active play is one turn. Each item
 * that has reached its level and finished its cooldown rolls its chance:
 * `baseChance` plus `recovery` percentage points per missed roll since it
 * last appeared. At most `maxSpawn` winners appear per turn, higher rarity
 * first; the rest count as missed. Winners appear at a random moment within
 * the first `spread` of the turn. The clocks are run-wide, so cooldowns carry
 * across levels.
 */
import { SPAWN_TABLE_KINDS, type SpawnTableKind } from '../config/schemas.ts';
import { passesSpawnRules } from './spawn-rules.ts';
import type { World } from '../world/types.ts';

const tableRules = (world: World) => world.config.rules.collectables.spawnTable;

/** Whether an item takes part in this turn's roll (see spawn-rules.ts). */
export const isEligible = (world: World, kind: SpawnTableKind): boolean => passesSpawnRules(world, kind);

/** This turn's chance for an eligible item, capped at 1. */
export function rollChance(world: World, kind: SpawnTableKind): number {
  const rules = tableRules(world);
  const misses = world.run.spawnTable.clocks[kind].misses;
  return Math.min(1, rules.baseChance + (rules.items[kind].recovery / 100) * misses);
}

/** Roll every eligible item once; returns the winners allowed to appear, rarest first. */
export function rollTurn(world: World): SpawnTableKind[] {
  const rules = tableRules(world);
  const clocks = world.run.spawnTable.clocks;
  const winners: SpawnTableKind[] = [];
  for (const kind of SPAWN_TABLE_KINDS) {
    if (!isEligible(world, kind)) continue;
    if (world.rng.chance(rollChance(world, kind))) winners.push(kind);
    else clocks[kind].misses += 1;
  }
  winners.sort((a, b) => rules.items[b].rarity - rules.items[a].rarity);
  for (const kind of winners.slice(rules.maxSpawn)) clocks[kind].misses += 1;
  return winners.slice(0, rules.maxSpawn);
}

/** Advance the table by `dt` seconds of active play; `spawn` places a due item. */
export function updateSpawnTable(world: World, dt: number, spawn: (kind: SpawnTableKind) => void): void {
  const rules = tableRules(world);
  const table = world.run.spawnTable;
  for (const kind of SPAWN_TABLE_KINDS) table.clocks[kind].sinceSpawn += dt;
  table.turnTimer -= dt;
  if (table.turnTimer <= 0) {
    table.turnTimer += rules.spawnTime;
    for (const kind of rollTurn(world)) {
      table.pending.push({ kind, delay: world.rng.float() * rules.spawnTime * rules.spread });
    }
  }
  for (const p of table.pending) p.delay -= dt;
  const due = table.pending.filter((p) => p.delay <= 0);
  table.pending = table.pending.filter((p) => p.delay > 0);
  for (const p of due) spawn(p.kind);
}
