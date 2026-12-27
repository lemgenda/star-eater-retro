import { describe, expect, it } from 'vitest';
import { ConfigError, buildConfig, bundledRawConfig } from '../../js/modules/config/game-config.ts';
import { getLocale, isStringKey, pickLocale, setLocale, t, type LocaleHints } from '../../js/modules/ui/i18n.ts';
import { stringsEn } from '../../js/modules/ui/strings-en.ts';
import { stringsHr } from '../../js/modules/ui/strings-hr.ts';

const EMOJI = /\p{Extended_Pictographic}/u;

describe('config validation', () => {
  it('accepts the bundled data', () => {
    const cfg = buildConfig(bundledRawConfig());
    expect(cfg.enemiesByIndex).toHaveLength(16);
    expect(cfg.bossOrder.map((b) => b.level)).toEqual([15, 30, 45, 60, 75]);
    for (const boss of cfg.bossOrder) expect(boss.phases).toHaveLength(3);
  });

  it('rejects a schema violation with file and path', () => {
    const raw = bundledRawConfig();
    const game = structuredClone(raw.game) as { player: { maxLives: unknown } };
    game.player.maxLives = 'nine';
    expect(() => buildConfig({ ...raw, game })).toThrow(ConfigError);
    try {
      buildConfig({ ...raw, game });
    } catch (error) {
      if (!(error instanceof ConfigError)) throw error;
      expect(error.message).toContain('game.json');
      expect(error.issues.some((i) => i.startsWith('player.maxLives'))).toBe(true);
    }
  });

  it('rejects broken cross-references', () => {
    const raw = bundledRawConfig();
    const progression = structuredClone(raw.progression) as { bossLevels: { level: number; boss: string }[] };
    const first = progression.bossLevels[0];
    if (first === undefined) throw new Error('fixture needs a boss level');
    first.level = 16;
    expect(() => buildConfig({ ...raw, progression })).toThrow(/level mismatch/);
  });

  it('takes tier levels from enemies.json and rejects a gap or overlap', () => {
    const cfg = buildConfig(bundledRawConfig());
    for (const tier of cfg.progression.tiers) expect(tier.levels).toEqual(cfg.enemies.get(tier.newType)?.levels);
    const raw = bundledRawConfig();
    const enemies = structuredClone(raw.enemies) as { enemies: { id: string; levels: [number, number] }[] };
    const silver = enemies.enemies.find((e) => e.id === 'rammer.silver');
    if (silver === undefined) throw new Error('fixture needs rammer.silver');
    silver.levels = [4, 6];
    expect(() => buildConfig({ ...raw, enemies })).toThrow(/rammer\.silver levels start at 4, expected 16/);
  });
});

describe('i18n', () => {
  it('has the same keys in English and Croatian', () => {
    expect(Object.keys(stringsHr).sort()).toEqual(Object.keys(stringsEn).sort());
  });

  it('has no empty strings and no emojis', () => {
    for (const table of [stringsEn, stringsHr]) {
      for (const value of Object.values(table)) {
        expect(value.trim()).not.toBe('');
        expect(EMOJI.test(value)).toBe(false);
      }
    }
  });

  it('uses the same placeholders in both languages', () => {
    const holes = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '').sort();
    for (const key of Object.keys(stringsEn) as (keyof typeof stringsEn)[]) {
      expect(holes(stringsHr[key]), key).toEqual(holes(stringsEn[key]));
    }
  });

  const first = (hints: Partial<LocaleHints> = {}): string => pickLocale({ device: null, account: null, timeZone: 'Europe/Berlin', languages: ['de-DE'], ...hints });

  it('takes the choice on the device, then that of the account, over every hint', () => {
    expect(first({ device: 'en', account: 'hr', timeZone: 'Europe/Zagreb', languages: ['hr'] })).toBe('en');
    expect(first({ account: 'en', timeZone: 'Europe/Zagreb', languages: ['hr'] })).toBe('en');
    expect(first({ account: 'hr' })).toBe('hr');
  });

  it.each(['Europe/Zagreb', 'Europe/Belgrade', 'Europe/Sarajevo', 'Europe/Podgorica'])('starts in Croatian in %s, whatever the browser speaks', (timeZone) => {
    expect(first({ timeZone, languages: ['en-US'] })).toBe('hr');
  });

  it('elsewhere starts in Croatian for a Croatian browser only', () => {
    expect(first({ languages: ['hr-HR', 'en'] })).toBe('hr');
    expect(first({ languages: ['de-DE'] })).toBe('en');
    for (const timeZone of ['Europe/Ljubljana', 'Europe/Skopje', 'UTC']) expect(first({ timeZone, languages: ['sl', 'en'] })).toBe('en');
  });

  it('interpolates parameters in the active locale', () => {
    setLocale('en');
    expect(t('announce.level', { level: 7 })).toContain('7');
    setLocale('hr');
    expect(getLocale()).toBe('hr');
    expect(t('announce.level', { level: 7 })).toContain('7');
    setLocale('en');
    expect(isStringKey('announce.level')).toBe(true);
    expect(isStringKey('nope.missing')).toBe(false);
  });
});
