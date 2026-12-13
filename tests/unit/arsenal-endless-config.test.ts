import { describe, expect, it } from 'vitest';
import { ConfigError, buildConfig, bundledRawConfig } from '../../js/modules/config/game-config.ts';
import { TOKEN_GAIN_SECONDS } from '../../shared/progress-contract.ts';

const clone = <T>(value: T): T => structuredClone(value);

describe('arsenal and endless data files', () => {
  it('load with the approved design values', () => {
    const cfg = buildConfig(bundledRawConfig());
    const blaster = cfg.arsenal.starBlaster;
    expect(blaster.unlock).toEqual({ fromLevel: 61, toLevel: 74, startChance: 0.1, appearAfter: [3, 12] });
    expect(blaster.magazine).toEqual({ unlockCapacity: 20, storageStep: 20, maxCapacity: 1000 });
    expect(Object.values(blaster.stats).map((t) => [t.milestone, t.badge])).toEqual([
      [15000, 'UltraLongRange'],
      [10000, 'FullBurst'],
      [20000, 'SupersonicAmmo'],
      [25000, 'StarCoreAmmo'],
    ]);
    // The prompt pack's goals (spec 20.6) divided by 100, as design 2.2 decided;
    // overheat and sweep duration keep today's goals (D-09).
    const beam = cfg.arsenal.noseBeam;
    expect(Object.values(beam.stats).map((t) => t.milestone * 100)).toEqual([
      450000, 300000, 1050000, 1300000, 1900000, 1575000, 2750000, 675000,
    ]);
    expect(beam.dualLaser).toEqual({ track: 'damagePerSecond', rank: 8, badge: 'DualLaser', tip: { forward: -0.34, side: 0.4 } });
    expect(beam.rearSweep).toEqual({ track: 'damagePerSecond', rank: 10, angle: 100, time: 0.6 });
    expect(cfg.arsenal.starBlaster.guns).toMatchObject({ wingRank: 3, fullRank: 10 });
    expect(cfg.endless.components.energyCell.rarity).toEqual({ min: 4, max: 15 });
    expect(cfg.rules.collectables.rarities['4']).toEqual({ cooldown: 133, recovery: 4 });
  });

  it('lets the Worker accept a token as often as the spawn table can place one', () => {
    const items = buildConfig(bundledRawConfig()).spawnTables.endless.items;
    expect(TOKEN_GAIN_SECONDS).toEqual({ save: items.saveToken?.cooldown, load: items.loadToken?.cooldown });
    expect(TOKEN_GAIN_SECONDS.save).toBe(190);
  });

  it('keeps cooldown times recovery near 540 for every rarity', () => {
    const { rarities } = buildConfig(bundledRawConfig()).rules.collectables;
    for (const r of Object.values(rarities)) {
      expect(r.cooldown * r.recovery).toBeGreaterThan(500);
      expect(r.cooldown * r.recovery).toBeLessThan(600);
    }
  });

  it('rejects a mastery track whose start equals its best', () => {
    const raw = bundledRawConfig();
    const arsenal = clone(raw.arsenal) as { starBlaster: { stats: { range: { best: number } } } };
    arsenal.starBlaster.stats.range.best = 200;
    expect(() => buildConfig({ ...raw, arsenal })).toThrow(ConfigError);
  });

  it('rejects an unlock window that reaches the final boss level', () => {
    const raw = bundledRawConfig();
    const arsenal = clone(raw.arsenal) as { starBlaster: { unlock: { toLevel: number } } };
    arsenal.starBlaster.unlock.toLevel = 75;
    expect(() => buildConfig({ ...raw, arsenal })).toThrow(/final boss level/);
  });

  it('rejects a rarity outside 1 to 8 and duplicate perks', () => {
    const raw = bundledRawConfig();
    const endless = clone(raw.endless) as {
      collectables: { bullet: { rarity: number } };
      perks: { list: { id: string; value: number; maxPicks: number }[] };
    };
    endless.collectables.bullet.rarity = 9;
    expect(() => buildConfig({ ...raw, endless })).toThrow(ConfigError);
    const dup = clone(raw.endless) as typeof endless;
    dup.perks.list.push({ id: 'magnet', value: 1, maxPicks: 1 });
    expect(() => buildConfig({ ...raw, endless: dup })).toThrow(/duplicate perk/);
  });
});
