import { describe, expect, it, vi } from 'vitest';
import gameJson from '../../data/game.json';
import { spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { checkComboReward, collectableSystem } from '../../js/modules/collectables/collectable-system.ts';
import { isEligible, rollChance, rollTurn, updateSpawnTable } from '../../js/modules/collectables/spawn-table.ts';
import { buildConfig, bundledRawConfig } from '../../js/modules/config/game-config.ts';
import { gameFileSchema, type CollectableKind } from '../../js/modules/config/schemas.ts';
import { newSpawnTable } from '../../js/modules/world/world.ts';
import type { SpawnClock, World } from '../../js/modules/world/types.ts';
import { advanceLevel } from '../../js/modules/progression/level-flow.ts';
import { config, newWorld } from '../helpers/world.ts';

const table = config().spawnTables.campaign;
const blueCooldown = table.items.blueStar?.cooldown ?? Number.NaN;

function clock(w: World, kind: CollectableKind): SpawnClock {
  const c = w.run.spawnTable.clocks[kind];
  if (c === undefined) throw new Error(`no clock for ${kind}`);
  return c;
}

function activeWorld(level: number): ReturnType<typeof newWorld> {
  const w = newWorld({ startLevel: level });
  w.flow.phase = 'active';
  return w;
}

describe('spawn table config', () => {
  it('holds the designed values', () => {
    expect(table.spawnTime).toBe(20);
    expect(table.maxSpawn).toBe(2);
    expect(table.baseChance).toBe(0.2);
    expect(table.items.redRocket).toEqual({ rarity: 7, cooldown: 350, recovery: 1.7, fromLevel: 13 });
  });

  it('has the Santa Life in the campaign only while the season runs', () => {
    const inSeason = buildConfig(bundledRawConfig(), true).spawnTables.campaign;
    expect(inSeason.items.santaLife).toEqual({ rarity: 8, cooldown: 450, recovery: 1.2, fromLevel: 13 });
    expect(table.items.santaLife).toBeUndefined();
    expect(table.kinds).toEqual(inSeason.kinds.filter((kind) => kind !== 'santaLife'));
  });

  it('rejects a table without an item or with a zero spawn cap', () => {
    const { greenStar, blueStar } = gameJson.collectables.spawnTable.items;
    const items = { greenStar, blueStar };
    const withoutRocket = {
      ...gameJson,
      collectables: { ...gameJson.collectables, spawnTable: { ...gameJson.collectables.spawnTable, items } },
    };
    const zeroCap = {
      ...gameJson,
      collectables: { ...gameJson.collectables, spawnTable: { ...gameJson.collectables.spawnTable, maxSpawn: 0 } },
    };
    expect(gameFileSchema.safeParse(withoutRocket).success).toBe(false);
    expect(gameFileSchema.safeParse(zeroCap).success).toBe(false);
  });
});

describe('spawn table eligibility', () => {
  it('has the Pilot Change Token in every mode, after a full cooldown of play', () => {
    for (const id of ['campaign', 'endless', 'santa'] as const) {
      const item = config().spawnTables[id].items.pilotToken;
      expect(item).toMatchObject({ rarity: 9, fromLevel: 1, earned: true });
      expect(item?.cooldown).toBeCloseTo(553.7, 1);
      expect(newSpawnTable(config(), id).clocks.pilotToken).toEqual({ sinceSpawn: 0, misses: 0 });
    }
    const w = activeWorld(1);
    w.run.tokens = { pilot: 0 };
    expect(isEligible(w, 'pilotToken')).toBe(false);
    clock(w, 'pilotToken').sinceSpawn = 554;
    expect(isEligible(w, 'pilotToken')).toBe(true);
    w.run.tokens = null;
    expect(isEligible(w, 'pilotToken')).toBe(false);
  });

  it('starts every item off cooldown and gates it by level', () => {
    expect(isEligible(activeWorld(3), 'greenStar')).toBe(false);
    const w = activeWorld(13);
    expect((['greenStar', 'blueStar', 'redRocket'] as const).every((k) => isEligible(w, k))).toBe(true);
    expect(isEligible(activeWorld(12), 'redRocket')).toBe(false);
  });

  it('holds an item back for its whole cooldown after it appears', () => {
    const w = activeWorld(13);
    spawnCollectable(w, 'blueStar', { x: 100, y: 100 });
    w.collectables = [];
    clock(w, 'blueStar').sinceSpawn = blueCooldown - 0.01;
    expect(isEligible(w, 'blueStar')).toBe(false);
    clock(w, 'blueStar').sinceSpawn = blueCooldown;
    expect(isEligible(w, 'blueStar')).toBe(true);
  });

  it('counts every spawn-table appearance, collected or not', () => {
    const w = activeWorld(13);
    clock(w, 'redRocket').misses = 4;
    spawnCollectable(w, 'redRocket', { x: 100, y: 100 });
    expect(clock(w, 'redRocket')).toEqual({ sinceSpawn: 0, misses: 0 });
  });

  it('skips an item that is already on the field', () => {
    const w = activeWorld(13);
    spawnCollectable(w, 'greenStar', { x: 100, y: 100 });
    clock(w, 'greenStar').sinceSpawn = 1000;
    expect(isEligible(w, 'greenStar')).toBe(false);
  });
});

describe('spawn table rolls', () => {
  it('adds recovery percentage points per missed roll, capped at 1', () => {
    const w = activeWorld(13);
    expect(rollChance(w, 'redRocket')).toBeCloseTo(0.2);
    clock(w, 'redRocket').misses = 10;
    expect(rollChance(w, 'redRocket')).toBeCloseTo(0.2 + 0.017 * 10);
    clock(w, 'greenStar').misses = 100;
    expect(rollChance(w, 'greenStar')).toBe(1);
  });

  it('counts a lost roll as a miss', () => {
    const w = activeWorld(13);
    vi.spyOn(w.rng, 'chance').mockReturnValue(false);
    expect(rollTurn(w)).toEqual([]);
    expect(clock(w, 'greenStar').misses).toBe(1);
    expect(clock(w, 'redRocket').misses).toBe(1);
  });

  it('lets at most maxSpawn winners appear, rarest first; the rest count as missed', () => {
    const w = activeWorld(13);
    vi.spyOn(w.rng, 'chance').mockReturnValue(true);
    expect(rollTurn(w)).toEqual(['redRocket', 'blueStar']);
    expect(clock(w, 'greenStar').misses).toBe(1);
    expect(clock(w, 'redRocket').misses).toBe(0);
  });
});

describe('spawn table turns', () => {
  it('rolls once per turn and places winners within the spread of the turn', () => {
    const w = activeWorld(13);
    vi.spyOn(w.rng, 'chance').mockReturnValue(true);
    const spawned: CollectableKind[] = [];
    const place = (k: CollectableKind): void => {
      spawned.push(k);
    };
    updateSpawnTable(w, table.spawnTime - 0.5, place);
    expect(w.run.spawnTable.pending).toEqual([]);
    updateSpawnTable(w, 0.5, place);
    expect(w.run.spawnTable.pending.map((p) => p.kind)).toEqual(['redRocket', 'blueStar']);
    for (const p of w.run.spawnTable.pending) expect(p.delay).toBeLessThan(table.spawnTime * table.spread);
    for (let t = 0; t < table.spawnTime * table.spread; t += 0.5) updateSpawnTable(w, 0.5, place);
    expect(spawned.sort()).toEqual(['blueStar', 'redRocket']);
  });

  it('keeps the clocks running across levels', () => {
    const w = activeWorld(13);
    spawnCollectable(w, 'redRocket', { x: 100, y: 100 });
    clock(w, 'redRocket').sinceSpawn = 123;
    advanceLevel(w);
    expect(clock(w, 'redRocket').sinceSpawn).toBe(123);
  });

  it('only advances during active normal-level play', () => {
    const w = activeWorld(13);
    const start = w.run.spawnTable.turnTimer;
    w.flow.phase = 'clear';
    collectableSystem.update(w, 5);
    expect(w.run.spawnTable.turnTimer).toBe(start);
    w.flow.phase = 'active';
    collectableSystem.update(w, 5);
    expect(w.run.spawnTable.turnTimer).toBe(start - 5);
  });
});

describe('Purple Star combo reward', () => {
  it('appears on every 10th combo from level 10', () => {
    const w = activeWorld(10);
    w.run.combo = 5;
    checkComboReward(w);
    expect(w.collectables.some((c) => c.kind === 'purpleStar')).toBe(false);
    w.run.combo = 10;
    checkComboReward(w);
    expect(w.collectables.filter((c) => c.kind === 'purpleStar')).toHaveLength(1);
  });
});
