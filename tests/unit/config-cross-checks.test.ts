/** Every cross reference between the data files is refused when it breaks. */
import { describe, expect, it } from 'vitest';
import { arsenalFileSchema } from '../../js/modules/config/arsenal-schema.ts';
import { endlessFileSchema } from '../../js/modules/config/endless-schema.ts';
import { ConfigError, buildConfig, bundledRawConfig, enemyByIndex, enemyDef, bossDef } from '../../js/modules/config/game-config.ts';
import { miniBossesFileSchema } from '../../js/modules/config/mini-boss-schema.ts';
import { bossesFileSchema, enemiesFileSchema, progressionFileSchema } from '../../js/modules/config/schemas.ts';
import { config } from '../helpers/world.ts';

/** The bundled data, parsed so a test can change one value; each call is a new copy. */
function files() {
  const raw = structuredClone(bundledRawConfig());
  return {
    game: raw.game,
    enemies: enemiesFileSchema.parse(raw.enemies),
    bosses: bossesFileSchema.parse(raw.bosses),
    progression: progressionFileSchema.parse(raw.progression),
    miniBosses: miniBossesFileSchema.parse(raw.miniBosses),
    arsenal: arsenalFileSchema.parse(raw.arsenal),
    endless: endlessFileSchema.parse(raw.endless),
    difficulty: raw.difficulty,
    wingmen: raw.wingmen,
    lemnet: raw.lemnet,
  };
}
type Files = ReturnType<typeof files>;

function first<T>(list: readonly T[]): T {
  const [item] = list;
  if (item === undefined) throw new Error('empty list');
  return item;
}

function issuesOf(raw: Parameters<typeof buildConfig>[0]): readonly string[] {
  try {
    buildConfig(raw);
  } catch (error) {
    if (error instanceof ConfigError) return error.issues;
    throw error;
  }
  return [];
}

const withArsenal = (f: Files, over: Partial<Files['arsenal']>): Files => ({ ...f, arsenal: { ...f.arsenal, ...over } });
const withParts = (f: Files, over: Partial<Files['endless']['components']>): Files => ({
  ...f,
  endless: { ...f.endless, components: { ...f.endless.components, ...over } },
});

const CASES: readonly [name: string, change: (f: Files) => Files, issue: string][] = [
  ['an enemy listed twice', (f) => ({ ...f, enemies: { ...f.enemies, enemies: [...f.enemies.enemies.slice(0, -1), first(f.enemies.enemies)] } }), 'enemies: duplicate id'],
  ['a boss listed twice', (f) => ({ ...f, bosses: { ...f.bosses, bosses: [...f.bosses.bosses.slice(0, -1), first(f.bosses.bosses)] } }), 'bosses: duplicate id'],
  [
    'tiers out of order',
    (f) => ({ ...f, progression: { ...f.progression, tiers: [...f.progression.tiers].reverse() } }),
    'out of introduction order',
  ],
  [
    'a tier with a level too few',
    (f) => {
      const [tier, ...rest] = f.progression.tiers;
      if (tier === undefined) throw new Error('no tiers');
      return { ...f, progression: { ...f.progression, tiers: [{ ...tier, counts: tier.counts.slice(1) }, ...rest] } };
    },
    'counts length',
  ],
  [
    'a mixed band that starts late',
    (f) => {
      const { mixed } = f.progression;
      return { ...f, progression: { ...f.progression, mixed: { ...mixed, levels: [mixed.levels[0] + 1, mixed.levels[1]] } } };
    },
    'mixed band starts at',
  ],
  [
    'a mixed band with a level too few',
    (f) => ({ ...f, progression: { ...f.progression, mixed: { ...f.progression.mixed, counts: f.progression.mixed.counts.slice(1) } } }),
    'mixed counts length mismatch',
  ],
  ['a magazine past its limit', (f) => withParts(f, { ammoMagazine: { ...f.endless.components.ammoMagazine, max: 9999 } }), 'ammoMagazine max'],
  ['an energy cell past its limit', (f) => withParts(f, { energyCell: { ...f.endless.components.energyCell, max: 9999 } }), 'energyCell max'],
  [
    'a hull component that ends elsewhere',
    (f) => withParts(f, { structuralIntegrity: { ...f.endless.components.structuralIntegrity, max: 9999 } }),
    'structuralIntegrity must run',
  ],
  [
    'a shield capacitor past the shield',
    (f) => {
      const { shieldCapacitor: c } = f.arsenal;
      return withArsenal(f, { shieldCapacitor: { ...c, stats: { ...c.stats, capacity: { ...c.stats.capacity, best: 9999 } } } });
    },
    'shieldCapacitor must start',
  ],
  [
    'a shield regulator past the limit',
    (f) => {
      const { shieldRegulator: r } = f.arsenal;
      return withArsenal(f, { shieldRegulator: { ...r, stats: { ...r.stats, regen: { ...r.stats.regen, best: 9999 } } } });
    },
    'shieldRegulator must start',
  ],
  [
    'a beam unlock above the last component level',
    (f) => {
      const { noseBeam: b } = f.arsenal;
      return withArsenal(f, { noseBeam: { ...b, unlock: { ...b.unlock, structuralIntegrityLevel: 999 } } });
    },
    'beam unlock level above',
  ],
  [
    'a mini boss with a skill its boss does not have',
    (f) => ({ ...f, miniBosses: { ...f.miniBosses, skills: { ...f.miniBosses.skills, meteorCommander: ['acidRain'] as const } } }),
    'acidRain is no attack of meteorCommander',
  ],
  [
    'a mini boss after its boss',
    (f) => ({ ...f, miniBosses: { ...f.miniBosses, levels: [...f.miniBosses.levels, { ...first(f.miniBosses.levels), level: 16 }] } }),
    'level 16 is not before meteorCommander',
  ],
  [
    'a milestone above the last rank',
    (f) => ({ ...f, arsenal: { ...f.arsenal, masteryRanks: 1 } }),
    'rank above masteryRanks',
  ],
  [
    'a milestone listed twice',
    (f) => {
      const { starBlaster: s } = f.arsenal;
      return withArsenal(f, { starBlaster: { ...s, milestones: [...s.milestones, first(s.milestones)] } });
    },
    'duplicate milestone id',
  ],
  [
    'a boss without a price for one of its skills',
    (f) => {
      const { bossPrices } = f.lemnet as { bossPrices: Record<string, { whole: number; skills: object }> };
      return { ...f, lemnet: { ...(f.lemnet as object), bossPrices: { ...bossPrices, theMachine: { whole: 5, skills: {} } } } };
    },
    'the prices of theMachine do not match its skills',
  ],
];

describe('config cross references', () => {
  it('accepts the bundled data', () => {
    expect(issuesOf(files())).toEqual([]);
  });

  it.each(CASES)('refuses %s', (_name, change, issue) => {
    expect(issuesOf(change(files())).join('; ')).toContain(issue);
  });

  it('refuses a lookup of something the data does not hold', () => {
    const cfg = config();
    expect(enemyByIndex(cfg, 1).index).toBe(1);
    expect(() => enemyByIndex(cfg, 0)).toThrow(RangeError);
    expect(() => enemyDef({ ...cfg, enemies: new Map() }, 'rammer.teal')).toThrow(RangeError);
    expect(() => bossDef({ ...cfg, bosses: new Map() }, 'meteorCommander')).toThrow(RangeError);
  });
});
