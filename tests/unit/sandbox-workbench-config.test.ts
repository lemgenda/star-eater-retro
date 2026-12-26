import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { appearanceFile, gameSettings, gameSheet, isSheetFile, MAPPER_BUCKETS, mountSliders, ownSheet, parseWorkbenchFile } from '../../sandbox/workbench-config.ts';
import { shipAppearanceConfig } from '../../shared/ship-appearance.ts';
import { CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS as DESIGNS } from '../../shared/ship-designs.ts';
import { DEFAULT_PART_LAYOUT, SHIP_PARTS } from '../../shared/ship-part-layout.ts';
import { shipFlightSettings } from '../../shared/ship-flight-settings.ts';

const EMPTY = { version: 1, settings: {}, assignments: {} };
const each = <T>(value: (design: (typeof DESIGNS)[number], at: number) => T): Record<(typeof DESIGNS)[number], T> =>
  Object.fromEntries(DESIGNS.map((design, at) => [design, value(design, at)])) as Record<(typeof DESIGNS)[number], T>;

/** A session in which no setting has the value of the game. */
const session = () => ({
  version: 1,
  visualStyle: '3d',
  chassisPreset: 'santa',
  modernDesign: 'scout',
  mountStyle: 'modern',
  appearance: {
    hullColor: '#112233', decalColor: '#445566', decalNone: false,
    weaponColours: { blaster: '#010203', beam: null, ion: '#040506' },
    weaponEffects: { blaster: 'alien', beam: 'alien', ion: 'fire' },
  },
  flight: { zeroG: false, driftPct: 0.3333, turnSpeed: 4.123, spinInertia: 0.105, acceleration: 999, brakeRatio: 0.555, maxSpeed: 321 },
  mountTables: {
    retro: shipAppearanceConfig.mounts.retro,
    modern: { ...shipAppearanceConfig.mounts.modern, engine: { x: -0.123, y: 0.004 } },
    futuristic: shipAppearanceConfig.mounts.futuristic,
  },
  upgrades: { hull: 3, projDmg: 7 },
  settings: Object.fromEntries(MAPPER_BUCKETS.map((bucket, at) => [bucket, {
    orientation: 'up', shieldOrientation: at % 2 === 0 ? 'up' : 'down', shieldSource: 'css', shieldY: at + 0.5, shieldScale: 100.5 + at, keyThresh: at, showCrosshair: true,
  }])),
  assignments: each((design) => (design === 'comet' ? { top: 'player/mine_topdown.webp', own: true } : { top: gameSheet('shadow').name })),
});

describe('the files of the ship sandbox', () => {
  it('reads every part of a session as it was written, and ignores what it does not know', () => {
    const file = session();
    const parts = parseWorkbenchFile({ ...file, somethingNew: 5, appearance: { ...file.appearance, glitter: true } });
    expect(parts).toMatchObject({
      kind: 'workbench', visualStyle: '3d', chassisPreset: 'santa', modernDesign: 'scout', mountStyle: 'modern',
      hullColor: '#112233', decalColor: '#445566', decalNone: false,
      flight: file.flight, mountTables: file.mountTables, upgrades: file.upgrades, settings: file.settings,
    });
    expect(parts.weapons).toEqual({ weaponColours: file.appearance.weaponColours, weaponEffects: file.appearance.weaponEffects });
    expect(parts.assignments?.comet).toEqual({ name: 'player/mine_topdown.webp', own: true });
    expect(parts.assignments?.hunter).toEqual({ name: 'player/shadow_topdown.webp', own: false });
  });

  it('keeps the moved parts of a ship in a session and in the file of the game', () => {
    const comet = { order: SHIP_PARTS.toReversed(), offsets: { ...DEFAULT_PART_LAYOUT.offsets, engine: { x: 0.12, y: -0.3 } } };
    const read = parseWorkbenchFile({ ...session(), partLayouts: { comet, hunter: { order: ['hull'] }, rocket: comet } });
    // What cannot be used takes the value of the game; an unknown ship is left out.
    expect(read.partLayouts).toEqual({ comet, hunter: DEFAULT_PART_LAYOUT });
    const { defaults, mounts } = shipAppearanceConfig;
    const file = appearanceFile(defaults, each(gameSettings), each(gameSheet), mounts, { comet, hunter: DEFAULT_PART_LAYOUT });
    expect(file.parts).toEqual({ comet });
    expect(parseWorkbenchFile(file).partLayouts).toMatchObject({ comet, hunter: DEFAULT_PART_LAYOUT, retro: DEFAULT_PART_LAYOUT });
    expect(appearanceFile(defaults, each(gameSettings), each(gameSheet), mounts, { comet: DEFAULT_PART_LAYOUT })).not.toHaveProperty('parts');
  });

  it('leaves out what an old file does not hold', () => {
    const parts = parseWorkbenchFile(EMPTY);
    expect(parts.settings).toEqual({});
    for (const key of ['visualStyle', 'chassisPreset', 'hullColor', 'decalNone', 'weapons', 'flight', 'mountTables', 'partLayouts', 'upgrades'] as const) expect(parts[key]).toBeUndefined();
    // No name for a picture means the picture of the game, not no picture.
    expect(parts.assignments).toEqual(each(gameSheet));
  });

  it('reads the oldest file there is with the values of the game for its missing fields', () => {
    const file: unknown = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../sandbox/star-eater-preset-config.json'), 'utf8'));
    const parts = parseWorkbenchFile(file);
    expect(parts.settings?.comet).toEqual({ ...gameSettings('comet'), orientation: 'up', shieldScale: 145 });
    expect(parts.settings?.shadow?.shieldOrientation).toBe('up');
    expect(parts.chassisPreset).toBe('shadow');
  });

  it('gives the one shield source of an old file only to the design it shows', () => {
    const old = { ...EMPTY, chassisPreset: 'white', appearance: { shieldSource: 'css' }, settings: { hunter: {}, comet: {} } };
    const parts = parseWorkbenchFile(old);
    expect([parts.chassisPreset, parts.settings?.hunter?.shieldSource, parts.settings?.comet?.shieldSource]).toEqual(['hunter', 'css', 'sprite']);
    // A newer file says it for each design, and that counts.
    const newer = parseWorkbenchFile({ ...old, settings: { hunter: { shieldSource: 'sprite' } } });
    expect(newer.settings?.hunter?.shieldSource).toBe('sprite');
  });

  it('builds the mount tables of files that have only sliders, per style or once for all', () => {
    const sliders = { ...mountSliders(shipAppearanceConfig.mounts.retro), mountNoseX: 0.1, mountNoseY: 0.05 };
    const nose = [{ x: 0.1, y: -0.05 }, { x: 0.1, y: 0.05 }];
    expect(parseWorkbenchFile({ ...EMPTY, mounts: sliders }).mountTables?.futuristic.modules.noseBlasters).toEqual(nose);
    const perStyle = parseWorkbenchFile({ ...EMPTY, mounts: { retro: sliders, modern: {}, futuristic: {} } }).mountTables;
    expect(perStyle?.retro.modules.noseBlasters).toEqual(nose);
    expect(perStyle?.modern).toEqual(shipAppearanceConfig.mounts.modern);
  });

  it('keeps numbers inside the range of their sliders', () => {
    const { settings } = parseWorkbenchFile({ ...EMPTY, settings: { hunter: { shieldY: 900, shieldScale: 1, keyThresh: 'x' } } });
    expect(settings?.hunter).toMatchObject({ shieldY: 60, shieldScale: 80, keyThresh: gameSettings('hunter').keyThresh });
  });

  it('refuses a broken file as a whole and says where', () => {
    expect(() => parseWorkbenchFile({ ...EMPTY, mountTables: { retro: {}, modern: {}, futuristic: {} } })).toThrow(/mountTables\.retro/);
    expect(() => parseWorkbenchFile({ ...EMPTY, version: 2 })).toThrow(/version/);
    expect(() => parseWorkbenchFile({ version: 1, flight: { driftPct: 5 } })).toThrow(/cannot be used/);
    expect(() => parseWorkbenchFile({ hello: 1 })).toThrow('Unsupported or invalid configuration file.');
    expect(() => parseWorkbenchFile(null)).toThrow('This is not a configuration file.');
  });

  it('reads the flight file of the game', () => {
    expect(parseWorkbenchFile(shipFlightSettings)).toEqual({ kind: 'flight', flight: shipFlightSettings.flight });
  });

  it('takes the appearance file of the game in and gives the same file back', () => {
    const file = structuredClone(shipAppearanceConfig);
    file.defaults = { visualStyle: 'modern', futuristicDesign: 'santa', hullColor: '#abcdef', decalColor: '#123456' };
    for (const [at, design] of DESIGNS.entries()) {
      file.futuristic.shields[design] = { source: 'css', orientation: 'up', scale: Number((1.085 + at / 1000).toFixed(3)), yOffset: at - 2.5 };
      file.futuristic.keyThresholds[design] = at;
      file.futuristic.orientations[design] = 'up';
    }
    file.futuristic.sheets.comet = 'player/new_topdown.webp';
    for (const [old, design] of [['white', 'hunter'], ['black', 'shadow'], ['blue', 'comet'], ['cherry', 'striker']] as const) {
      file.futuristic.shields[old] = file.futuristic.shields[design];
      file.futuristic.keyThresholds[old] = file.futuristic.keyThresholds[design];
      file.futuristic.orientations[old] = file.futuristic.orientations[design];
      file.futuristic.sheets[old] = file.futuristic.sheets[design];
    }
    const parts = parseWorkbenchFile(file);
    expect([parts.visualStyle, parts.chassisPreset, parts.decalNone]).toEqual(['2d', 'santa', false]);
    const { assignments, mountTables } = parts;
    if (assignments === undefined || mountTables === undefined) throw new Error('The file has pictures and mounts.');
    const settings = each((design) => ({ ...gameSettings(design), ...parts.settings?.[design] }));
    expect(appearanceFile(file.defaults, settings, assignments, mountTables)).toEqual(file);
  });

  it('names a picture of the user by the place it gets in the game', () => {
    expect(ownSheet('comet', 'mine_topdown.webp')).toEqual({ name: 'player/mine_topdown.webp', own: true });
    expect(ownSheet('santa', 'mine_topdown.webp').name).toBe('xmas/mine_topdown.webp');
    expect(isSheetFile(ownSheet('comet', 'mine_topdown.webp'), 'Mine_topdown.webp')).toBe(true);
    expect(isSheetFile(gameSheet('comet'), 'mine_topdown.webp')).toBe(false);
    // Older files name it without a folder.
    expect(parseWorkbenchFile({ ...EMPTY, assignments: { comet: { top: 'mine.webp' } } }).assignments?.comet).toEqual({ name: 'mine.webp', own: true });
    const sheets = { ...each(gameSheet), comet: ownSheet('comet', 'mine.webp') };
    expect(() => appearanceFile(shipAppearanceConfig.defaults, each(gameSettings), sheets, shipAppearanceConfig.mounts)).toThrow('Rename mine.webp');
  });
});
