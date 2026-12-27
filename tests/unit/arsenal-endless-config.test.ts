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
    // Spec 20.5: the pack's projectile order, rate of fire first (D-08).
    expect(Object.entries(blaster.stats).map(([id, t]) => [id, t.milestone, t.badge])).toEqual([
      ['fireInterval', 10000, 'FullBurst'],
      ['range', 15000, 'UltraLongRange'],
      ['bulletSpeed', 20000, 'SupersonicAmmo'],
      ['damage', 25000, 'StarCoreAmmo'],
    ]);
    // The pack's beam goals divided by 100 (the owner's laser rule), in the pack's order;
    // overheat chance and duration keep today's goals (D-09).
    const beam = cfg.arsenal.noseBeam;
    expect(Object.entries(beam.stats).map(([id, t]) => [id, t.milestone * 100])).toEqual([
      ['width', 300000],
      ['range', 450000],
      ['reachSpeed', 675000],
      ['energyUse', 1050000],
      ['cooldown', 1575000],
      ['damagePerSecond', 2750000],
      ['overheatChance', 1300000],
      ['duration', 1900000],
    ]);
    expect(beam.milestones).toContainEqual({ id: 'dualLaser', track: 'damagePerSecond', rank: 8, badge: 'DualLaser' });
    expect(beam.unlock).toEqual({ collectable: 'alienLaser', structuralIntegrityLevel: 5 });
    // The pack's Ion Pulse goals divided by 20, so the first matches today's radius goal (D-10, P-13).
    const ion = cfg.arsenal.ionPulse.stats;
    expect(Object.entries(ion).map(([id, t]) => [id, t.start, t.best, t.milestone * 20])).toEqual([
      ['radius', 300, 576, 5000],
      ['expandTime', 0.75, 0.3, 7500],
      ['damage', 20, 100, 15000],
      ['push', 0, 120, 15000],
      ['cooldown', 20, 10, 25000],
    ]);
    expect(cfg.endless.components.shieldGenerators.rarity).toEqual([5, 15]);
    expect(cfg.rules.collectables.rarities['4']).toEqual({ cooldown: 133, recovery: 4 });
  });

  it('lets the Worker accept a token as often as the spawn table can place one', () => {
    const items = buildConfig(bundledRawConfig()).spawnTables.endless.items;
    expect(TOKEN_GAIN_SECONDS).toEqual({ save: items.saveToken?.cooldown, load: items.loadToken?.cooldown, pilot: items.pilotToken?.cooldown });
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
