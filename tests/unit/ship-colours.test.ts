import { describe, expect, it } from 'vitest';
import enemiesJson from '../../data/enemies.json' with { type: 'json' };
import { baseHex, contrast, decalHex, isCustomColour, needsOutline, PALETTE, rgbDistance } from '../../shared/ship-colours.ts';
import { shipAppearanceConfig } from '../../shared/ship-appearance.ts';
import { DEFAULT_FUTURISTIC_SHIP_DESIGN, DEFAULT_MODERN_SHIP_DESIGN, MODERN_SHIP_DEFAULT_COLOURS } from '../../shared/ship-designs.ts';
import { loadShipLook, saveShipLook } from '../../js/modules/accounts/ship-look.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';

function enemyColours(node: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(node)) for (const v of node) enemyColours(v, found);
  else if (node !== null && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === 'color' && typeof value === 'string') found.add(value.toLowerCase());
      else enemyColours(value, found);
    }
  }
  return found;
}

describe('ship palette', () => {
  const all = [...PALETTE.base, ...PALETTE.decal];
  const enemies = [...enemyColours(enemiesJson)];

  it('keeps every colour readable on the arena background', () => {
    for (const c of all) expect(contrast(c.hex, PALETTE.arenaBackground), c.id).toBeGreaterThanOrEqual(PALETTE.minContrast);
  });

  it('keeps every colour away from the enemy colours, since colour tells what an enemy is', () => {
    expect(enemies.length).toBeGreaterThan(0);
    for (const c of all) {
      for (const e of enemies) expect(rgbDistance(c.hex, e), `${c.id} vs ${e}`).toBeGreaterThanOrEqual(PALETTE.minEnemyDistance);
    }
  });

  it('falls back to the configured hull and no decal', () => {
    expect(baseHex(null)).toBe(shipAppearanceConfig.defaults.hullColor);
    expect(baseHex('retired')).toBe(shipAppearanceConfig.defaults.hullColor);
    expect(decalHex(null)).toBeNull();
  });

  it('passes a custom colour through and outlines a hull too dark for the arena', () => {
    expect(isCustomColour('#123abc')).toBe(true);
    expect(isCustomColour('#123ABC')).toBe(false);
    expect(isCustomColour('scarlet')).toBe(false);
    expect(baseHex('#123abc')).toBe('#123abc');
    expect(decalHex('#123abc')).toBe('#123abc');
    expect(needsOutline('#030414')).toBe(true);
    expect(needsOutline('#dcc300')).toBe(false);
    for (const c of PALETTE.base) expect(needsOutline(c.hex), c.id).toBe(false);
  });
});

describe('ship look cache', () => {
  it('follows profile choices and returns to configured defaults when signed out', () => {
    const storage = new VersionedStorage(new MemoryStore());
    const designDefaults = MODERN_SHIP_DEFAULT_COLOURS[DEFAULT_MODERN_SHIP_DESIGN];
    const defaults = { ...STANDARD_WEAPONS, hull: designDefaults.hull, decal: designDefaults.decal, futuristicDesign: DEFAULT_FUTURISTIC_SHIP_DESIGN };
    expect(loadShipLook(storage)).toEqual(defaults);
    saveShipLook(storage, { shipBase: 'scarlet', shipDecal: 'ivory', shipBaseCustom: null, shipDecalCustom: null, futuristicDesign: 'shadow', ...STANDARD_WEAPONS });
    expect(loadShipLook(storage)).toEqual({ hull: '#f53900', decal: '#f3f5f7', futuristicDesign: 'shadow', ...STANDARD_WEAPONS });
    saveShipLook(storage, { shipBase: null, shipDecal: 'ivory', shipBaseCustom: '#030414', shipDecalCustom: '#a0e5ff', futuristicDesign: 'striker', ...STANDARD_WEAPONS });
    expect(loadShipLook(storage)).toEqual({ hull: '#030414', decal: '#a0e5ff', futuristicDesign: 'striker', ...STANDARD_WEAPONS });
    saveShipLook(storage, null);
    expect(loadShipLook(storage)).toEqual(defaults);
  });
});
