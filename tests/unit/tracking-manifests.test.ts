/**
 * The tracking manifests in docs/tracking/ stay in step with the code
 * (docs/tracking/README.md): every registered id is listed, and the two
 * spawn tables quote the data's numbers.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS } from '../../shared/stats-contract.ts';
import { BOSS_IDS, COLLECTABLE_KINDS, REWARD_IDS } from '../../js/modules/config/schemas.ts';
import type { SpawnTable } from '../../js/modules/config/spawn-tables.ts';
import { masteryTracks, milestonesFor } from '../../js/modules/mastery/mastery-tracks.ts';
import { MASTERY_COUNTERS } from '../../shared/progress-contract.ts';
import { config } from '../helpers/world.ts';

const DIR = join(import.meta.dirname, '..', '..', 'docs', 'tracking');
const read = (name: string): string => readFileSync(join(DIR, name), 'utf8');

const upgrades = read('upgrades-manifest.md');
const spawns = read('spawns-manifest.md');
const systems = read('systems-manifest.md');

/** Ids missing from a manifest, which quotes each id as inline code. */
const missing = (doc: string, ids: readonly string[]): string[] => ids.filter((id) => !doc.includes(`\`${id}\``));

/** The table rows (`| \`kind\` | a | b | ...`) of one manifest section, cells by kind. */
function sectionRows(doc: string, heading: string): Map<string, string[]> {
  const start = doc.indexOf(heading);
  expect(start, `section ${heading}`).toBeGreaterThanOrEqual(0);
  const end = doc.indexOf('\n#', start + heading.length);
  const rows = new Map<string, string[]>();
  for (const line of doc.slice(start, end === -1 ? undefined : end).split('\n')) {
    const match = /^\| `(\w+)` +\|(.*)\|$/u.exec(line);
    if (match?.[1] !== undefined && match[2] !== undefined) {
      rows.set(match[1], match[2].split('|').map((cell) => cell.trim()));
    }
  }
  return rows;
}

/** The kinds of a spawn table with the numbers its manifest row must quote. */
function expectedRows(table: SpawnTable, withLevel: boolean): Map<string, string[]> {
  return new Map(
    table.kinds.flatMap((kind) => {
      const item = table.items[kind];
      if (item === undefined) return [];
      const head = withLevel ? [item.rarity, item.fromLevel] : [item.rarity];
      return [[kind, [...head, Math.round(item.cooldown), Number(item.recovery.toFixed(1))].map(String)] as const];
    }),
  );
}

describe('tracking manifests', () => {
  it('list every collectable kind in the spawns manifest', () => {
    expect(missing(spawns, COLLECTABLE_KINDS)).toEqual([]);
  });

  it('list every reward, perk, mastery track and badge in the upgrades manifest', () => {
    const c = config();
    const tracks = masteryTracks(c);
    const badges = [
      ...tracks.flatMap((t) => (t.track.badge === undefined ? [] : [t.track.badge])),
      ...MASTERY_COUNTERS.flatMap((counter) => milestonesFor(c, counter).flatMap((m) => (m.milestone.badge === undefined ? [] : [m.milestone.badge]))),
    ];
    expect(missing(upgrades, REWARD_IDS)).toEqual([]);
    expect(missing(upgrades, c.endless.perks.list.map((p) => p.id))).toEqual([]);
    expect(missing(upgrades, MASTERY_COUNTERS)).toEqual([]);
    expect(missing(upgrades, tracks.map((t) => t.id))).toEqual([]);
    expect(missing(upgrades, badges)).toEqual([]);
  });

  it('list every enemy type, boss and achievement in the systems manifest', () => {
    const c = config();
    expect(missing(systems, [...c.enemies.keys()])).toEqual([]);
    expect(missing(systems, BOSS_IDS)).toEqual([]);
    expect(missing(systems, ACHIEVEMENTS.map((a) => a.id))).toEqual([]);
  });

  it('quote the campaign spawn table as the data defines it', () => {
    const rows = sectionRows(spawns, '### 1.2 Spawn Table');
    const expected = expectedRows(config().spawnTables.campaign, true);
    expect([...rows.keys()].sort()).toEqual([...expected.keys()].sort());
    for (const [kind, cells] of expected) expect(rows.get(kind)?.slice(0, cells.length), kind).toEqual(cells);
  });

  it('quote the Endless spawn table as the data defines it', () => {
    const rows = sectionRows(spawns, '### 2.1 Spawn Table');
    const expected = expectedRows(config().spawnTables.endless, false);
    expect([...rows.keys()].sort()).toEqual([...expected.keys()].sort());
    for (const [kind, cells] of expected) expect(rows.get(kind)?.slice(0, cells.length), kind).toEqual(cells);
  });
});
