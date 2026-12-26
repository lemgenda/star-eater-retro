import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { partLayoutOf, parseShipAppearanceConfig, shipAppearanceConfig } from '../../shared/ship-appearance.ts';
import { arrangedLayers, arrangedSheetRows, DEFAULT_PART_LAYOUT, isDefaultLayout, partOffset, PART_LAYOUT_KEYS, type PartLayout } from '../../shared/ship-part-layout.ts';
import { buildShipPresentation, FUTURISTIC_SHEET_LAYER_ORDER, SHIP_LAYER_IDS } from '../../shared/ship-presentation.ts';

const layers = buildShipPresentation({
  style: 'modern', hullColour: '#112233', decalColour: '#445566', engineRank: 1, hullRank: 1, beamRank: 1, blasterRank: 1, ionCoreRank: 1, shieldRank: 1,
  beamVisible: true, beamAnimation: 'idle', blasterVisible: true, blasterAnimation: 'idle', shieldVisible: true, thrusting: true, hullHit: false,
  blasterTracks: {}, beamTracks: {}, innerWingBlasters: false, thirdNoseBlaster: false, wingTipLasers: false,
});
const CHANGED: PartLayout = {
  order: ['ionCore', 'hull', 'engine', 'projectileWeapon', 'beamWeapon'],
  offsets: { ...DEFAULT_PART_LAYOUT.offsets, engine: { x: 0.1, y: -0.2 } },
};
const withParts = (parts: unknown): unknown => ({ ...shipAppearanceConfig, parts });

describe('the layout of the ship parts', () => {
  it('changes nothing while no ship has one', () => {
    expect(arrangedLayers(layers, DEFAULT_PART_LAYOUT).map((layer) => layer.id)).toEqual([...SHIP_LAYER_IDS]);
    expect(arrangedSheetRows(DEFAULT_PART_LAYOUT)).toEqual([...FUTURISTIC_SHEET_LAYER_ORDER]);
    for (const key of PART_LAYOUT_KEYS) if (shipAppearanceConfig.parts?.[key] === undefined) expect(partLayoutOf(key)).toBe(DEFAULT_PART_LAYOUT);
  });

  it('orders the parts, with the flames under the engine, the decal and the shield over the ship, and the shield of a sheet below', () => {
    expect(arrangedLayers(layers, CHANGED).map((layer) => layer.id)).toEqual(['ionCore', 'hull', 'engineGlow', 'engine', 'projectileWeapon', 'beamWeapon', 'decal', 'shield']);
    expect(arrangedSheetRows(CHANGED).map((row) => row.id)).toEqual(['shield', 'ionCore', 'hull', 'engine', 'projectileWeapon', 'beamWeapon']);
  });

  it('moves the flames with the engine, and never the hull, the decal or the shield', () => {
    expect(partOffset(CHANGED, 'engine')).toEqual({ x: 0.1, y: -0.2 });
    expect(partOffset(CHANGED, 'engineGlow')).toEqual({ x: 0.1, y: -0.2 });
    for (const id of ['hull', 'decal', 'shield', 'ionCore'] as const) expect(partOffset(CHANGED, id)).toEqual({ x: 0, y: 0 });
  });

  it('knows a changed layout from the one of the game', () => {
    expect(isDefaultLayout(structuredClone(DEFAULT_PART_LAYOUT))).toBe(true);
    expect(isDefaultLayout(CHANGED)).toBe(false);
    expect(isDefaultLayout({ ...DEFAULT_PART_LAYOUT, order: CHANGED.order })).toBe(false);
  });

  it('reads old design ids as the ship they stand for', () => {
    expect(partLayoutOf('white')).toBe(partLayoutOf('hunter'));
  });

  it('is refused in the file of the game with a part missing, twice, too far away or for an unknown ship', () => {
    expect(parseShipAppearanceConfig(withParts({ comet: CHANGED })).parts?.comet).toEqual(CHANGED);
    for (const wrong of [
      { comet: { ...CHANGED, order: CHANGED.order.slice(1) } },
      { comet: { ...CHANGED, order: ['hull', 'hull', 'engine', 'ionCore', 'beamWeapon'] } },
      { comet: { ...CHANGED, offsets: { ...CHANGED.offsets, engine: { x: 0.31, y: 0 } } } },
      { rocket: CHANGED },
    ]) expect(() => parseShipAppearanceConfig(withParts(wrong))).toThrow();
  });

  it('is read by nothing that decides where a shot starts', () => {
    const users = globSync('js/modules/**/*.ts').filter((file) => /ship-part-layout|partLayoutOf/u.test(readFileSync(file, 'utf8')));
    expect(users.length).toBeGreaterThan(0);
    for (const file of users) expect(file.replaceAll('\\', '/')).toMatch(/^js\/modules\/render\//u);
    expect(readFileSync('shared/ship-mount-geometry.ts', 'utf8')).not.toContain('part-layout');
  });
});
