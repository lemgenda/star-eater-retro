/**
 * Timed spawn table for special pickups. The campaign and Endless Mode each
 * have their own table (`config.spawnTables`). Every `spawnTime` seconds of
 * active play is one turn. Each item that has reached its level and
 * finished its cooldown rolls its chance: `baseChance` plus `recovery`
 * percentage points per missed roll since it last appeared. At most
 * `maxSpawn` winners appear per turn, higher rarity first; the rest count
 * as missed. Winners appear at a random moment within the first `spread` of
 * the turn; a winner that no longer helps by then does not appear and
 * counts as missed. The clocks are run-wide, so cooldowns carry across
 * levels.
 */
import type { CollectableKind } from '../config/schemas.ts';
import type { SpawnTable } from '../config/spawn-tables.ts';
import { passesSpawnRules, stillHelps } from './spawn-rules.ts';
import { spawnItem } from './spawn-item.ts';
import type { World } from '../world/types.ts';

/** The table of the run's current mode. */
const activeTable = (world: World): SpawnTable => world.config.spawnTables[world.run.mode];

/** Whether an item takes part in this turn's roll (see spawn-rules.ts). */
export const isEligible = (world: World, kind: CollectableKind): boolean =>
  activeTable(world).items[kind] !== undefined && passesSpawnRules(world, kind);

/** This turn's chance for an eligible item, capped at 1. */
export function rollChance(world: World, kind: CollectableKind): number {
  const table = activeTable(world);
  const misses = world.run.spawnTable.clocks[kind]?.misses ?? 0;
  return Math.min(1, table.baseChance + ((spawnItem(world, kind)?.recovery ?? 0) / 100) * misses);
}

const rarityOf = (world: World, kind: CollectableKind): number => spawnItem(world, kind)?.rarity ?? 0;

function miss(world: World, kind: CollectableKind): void {
  const clock = world.run.spawnTable.clocks[kind];
  if (clock !== undefined) clock.misses += 1;
}

/** Roll every eligible item once; returns the winners allowed to appear, rarest first. */
export function rollTurn(world: World): CollectableKind[] {
  const table = activeTable(world);
  const winners: CollectableKind[] = [];
  for (const kind of table.kinds) {
    if (!isEligible(world, kind)) continue;
    if (world.rng.chance(rollChance(world, kind))) winners.push(kind);
    else miss(world, kind);
  }
  winners.sort((a, b) => rarityOf(world, b) - rarityOf(world, a));
  for (const kind of winners.slice(table.maxSpawn)) miss(world, kind);
  return winners.slice(0, table.maxSpawn);
}

/** Advance the table by `dt` seconds of active play; `spawn` places a due item. */
export function updateSpawnTable(world: World, dt: number, spawn: (kind: CollectableKind) => void): void {
  const rules = activeTable(world);
  const table = world.run.spawnTable;
  for (const clock of Object.values(table.clocks)) clock.sinceSpawn += dt;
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
  for (const p of due) {
    if (stillHelps(world, p.kind)) spawn(p.kind);
    else miss(world, p.kind);
  }
}
