import { describe, expect, it } from 'vitest';
import enemiesJson from '../../data/enemies.json' with { type: 'json' };
import { baseHex, contrast, decalHex, isCustomColour, needsOutline, PALETTE, rgbDistance } from '../../shared/ship-colours.ts';
import { shipAppearanceConfig } from '../../shared/ship-appearance.ts';
import { DEFAULT_FUTURISTIC_SHIP_DESIGN } from '../../shared/ship-designs.ts';
import { loadShipLook, saveShipLook } from '../../js/modules/accounts/ship-look.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { stringsEn } from '../../js/modules/ui/strings-en.ts';
import { stringsHr } from '../../js/modules/ui/strings-hr.ts';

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

  it('names every colour in both languages', () => {
    for (const c of all) {
      for (const table of [stringsEn, stringsHr] as Record<string, string>[]) expect(table[`ship.colour.${c.id}`]).toBeTruthy();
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
    const defaults = { hull: shipAppearanceConfig.defaults.hullColor, decal: shipAppearanceConfig.defaults.decalColor, futuristicDesign: DEFAULT_FUTURISTIC_SHIP_DESIGN };
    expect(loadShipLook(storage)).toEqual(defaults);
    saveShipLook(storage, { shipBase: 'scarlet', shipDecal: 'ivory', shipBaseCustom: null, shipDecalCustom: null, futuristicDesign: 'shadow' });
    expect(loadShipLook(storage)).toEqual({ hull: '#f53900', decal: '#f3f5f7', futuristicDesign: 'shadow' });
    saveShipLook(storage, { shipBase: null, shipDecal: 'ivory', shipBaseCustom: '#030414', shipDecalCustom: '#a0e5ff', futuristicDesign: 'striker' });
    expect(loadShipLook(storage)).toEqual({ hull: '#030414', decal: '#a0e5ff', futuristicDesign: 'striker' });
    saveShipLook(storage, null);
    expect(loadShipLook(storage)).toEqual(defaults);
  });
});
