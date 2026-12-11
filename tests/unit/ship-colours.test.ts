import { describe, expect, it } from 'vitest';
import enemiesJson from '../../data/enemies.json' with { type: 'json' };
import { baseHex, contrast, decalHex, PALETTE, rgbDistance } from '../../shared/ship-colours.ts';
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

  it('falls back to the gold ship and no decal', () => {
    expect(baseHex(null)).toBe('#daa520');
    expect(baseHex('retired')).toBe('#daa520');
    expect(decalHex(null)).toBeNull();
  });
});

describe('ship look cache', () => {
  it('follows the profile and returns to gold when signed out', () => {
    const storage = new VersionedStorage(new MemoryStore());
    expect(loadShipLook(storage)).toEqual({ hull: '#daa520', decal: null });
    saveShipLook(storage, { shipBase: 'crimson', shipDecal: 'ivory' });
    expect(loadShipLook(storage)).toEqual({ hull: '#dc143c', decal: '#fffff0' });
    saveShipLook(storage, null);
    expect(loadShipLook(storage).hull).toBe('#daa520');
  });
});
