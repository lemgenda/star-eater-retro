import { describe, expect, it, vi } from 'vitest';
import * as z from 'zod';
import { LOCAL_LIMIT, deviceBest, insertScore, loadHighScores, recordHighScore, type LocalScore } from '../../js/modules/persistence/high-scores.ts';
import { loadMeta, updateMeta } from '../../js/modules/persistence/meta-progress.ts';
import { ACTIONS, DEFAULT_BINDINGS, SINGLE_KEY_ACTIONS, defaultSettings, loadSettings, saveSettings } from '../../js/modules/persistence/settings.ts';
import { loadShipLook, saveShipLook } from '../../js/modules/accounts/ship-look.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage, browserStorage, type RawStore } from '../../js/modules/persistence/storage-port.ts';
import { logRecords } from '../setup.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';

const score = (n: number, date = n): LocalScore => ({
  name: `P${n}`,
  score: n,
  level: 1,
  mode: 'campaign',
  assist: false,
  continues: 0,
  date,
});

class ThrowingStore implements RawStore {
  getItem(): string | null {
    throw new DOMException('denied', 'SecurityError');
  }
  setItem(): void {
    throw new DOMException('full', 'QuotaExceededError');
  }
}

describe('VersionedStorage', () => {
  it('round-trips values in a versioned envelope', () => {
    const raw = new MemoryStore();
    const store = new VersionedStorage(raw);
    store.write(STORAGE_KEYS.meta, { a: 1 });
    expect(JSON.parse(raw.getItem(STORAGE_KEYS.meta) ?? '')).toEqual({ v: 1, data: { a: 1 } });
    expect(store.read(STORAGE_KEYS.meta, z.object({ a: z.number() }))).toEqual({ a: 1 });
  });

  it('returns null and logs for corrupt or invalid data', () => {
    const raw = new MemoryStore();
    const store = new VersionedStorage(raw);
    raw.setItem(STORAGE_KEYS.meta, '{nope');
    expect(store.read(STORAGE_KEYS.meta, z.object({}))).toBeNull();
    raw.setItem(STORAGE_KEYS.meta, JSON.stringify({ v: 2, data: {} }));
    expect(store.read(STORAGE_KEYS.meta, z.object({}))).toBeNull();
    expect(logRecords.map((r) => r.event)).toEqual(['storage.corrupt', 'storage.invalid']);
  });

  it('falls back to memory when the browser store throws', () => {
    const store = new VersionedStorage(new ThrowingStore());
    store.write(STORAGE_KEYS.meta, { a: 2 });
    expect(store.read(STORAGE_KEYS.meta, z.object({ a: z.number() }))).toEqual({ a: 2 });
    expect(logRecords.some((r) => r.event === 'storage.writeFailed')).toBe(true);
  });
});

describe('storage failures', () => {
  const failing = (error: Error): RawStore => ({
    getItem: () => {
      throw error;
    },
    setItem: () => {
      throw error;
    },
  });

  it('reads nothing from a blocked store, then keeps new values in memory', () => {
    const store = new VersionedStorage(new ThrowingStore());
    expect(store.read(STORAGE_KEYS.meta, z.object({}))).toBeNull();
    expect(logRecords.map((r) => r.event)).toEqual(['storage.readFailed']);
    store.write(STORAGE_KEYS.meta, { a: 3 });
    expect(store.read(STORAGE_KEYS.meta, z.object({ a: z.number() }))).toEqual({ a: 3 });
  });

  it('never hides an error that is not a storage error', () => {
    const store = new VersionedStorage(failing(new RangeError('bug')));
    expect(() => store.read(STORAGE_KEYS.meta, z.object({}))).toThrow(RangeError);
    expect(() => {
      store.write(STORAGE_KEYS.meta, {});
    }).toThrow(RangeError);
  });

  it('uses the browser store, or memory when the browser refuses it', () => {
    const local = new MemoryStore();
    vi.stubGlobal('localStorage', local);
    browserStorage().write(STORAGE_KEYS.meta, { a: 1 });
    expect(local.getItem(STORAGE_KEYS.meta)).not.toBeNull();
    vi.unstubAllGlobals();

    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    let thrown: Error = new DOMException('denied', 'SecurityError');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get: () => {
        throw thrown;
      },
    });
    try {
      const memory = browserStorage();
      memory.write(STORAGE_KEYS.meta, { a: 2 });
      expect(memory.read(STORAGE_KEYS.meta, z.object({ a: z.number() }))).toEqual({ a: 2 });
      expect(logRecords.map((r) => r.event)).toEqual(['storage.unavailable']);
      thrown = new RangeError('bug');
      expect(() => browserStorage()).toThrow(RangeError);
    } finally {
      if (original === undefined) Reflect.deleteProperty(globalThis, 'localStorage');
      else Object.defineProperty(globalThis, 'localStorage', original);
    }
  });
});

describe('cached ship look compatibility', () => {
  it('normalizes a legacy Futuristic alias without losing cached colours', () => {
    const raw = new MemoryStore();
    const store = new VersionedStorage(raw);
    raw.setItem(STORAGE_KEYS.shipLook, JSON.stringify({
      v: 1,
      data: { base: '#123456', decal: '#abcdef', design: 'cherry', useDefaults: false },
    }));

    expect(loadShipLook(store)).toEqual({ hull: '#123456', decal: '#abcdef', futuristicDesign: 'striker', ...STANDARD_WEAPONS });
  });

  it('falls back only the design for an unknown cached ID and preserves colours', () => {
    const store = new VersionedStorage(new MemoryStore());
    store.write(STORAGE_KEYS.shipLook, { base: '#123456', decal: '#abcdef', design: 'retired-design', useDefaults: false });

    expect(loadShipLook(store)).toEqual({ hull: '#123456', decal: '#abcdef', futuristicDesign: 'hunter', ...STANDARD_WEAPONS });
  });

  it('writes canonical profile designs to the cache', () => {
    const store = new VersionedStorage(new MemoryStore());
    saveShipLook(store, {
      shipBase: null,
      shipDecal: null,
      shipBaseCustom: '#123456',
      shipDecalCustom: null,
      futuristicDesign: 'striker', ...STANDARD_WEAPONS,
    });

    expect(loadShipLook(store).futuristicDesign).toBe('striker');
  });
});

describe('local high scores', () => {
  it('keeps the top 10 sorted, earlier entries winning ties', () => {
    let table: LocalScore[] = [];
    for (let i = 1; i <= 12; i++) table = insertScore(table, score(i * 10)).table;
    expect(table).toHaveLength(LOCAL_LIMIT);
    expect(table[0]?.score).toBe(120);
    const tie = insertScore(table, { ...score(120, 9999), name: 'LATE' });
    expect(tie.rank).toBe(2);
    expect(insertScore(table, score(1)).rank).toBeNull();
  });

  it('records to storage and reports the device best', () => {
    const store = new VersionedStorage(new MemoryStore());
    expect(deviceBest(store)).toBeNull();
    expect(recordHighScore(store, score(50))).toBe(1);
    expect(recordHighScore(store, score(70))).toBe(1);
    expect(loadHighScores(store).map((s) => s.score)).toEqual([70, 50]);
    expect(deviceBest(store)?.score).toBe(70);
  });
});

describe('settings and meta progress', () => {
  it('defaults, saves and reloads settings', () => {
    const store = new VersionedStorage(new MemoryStore());
    expect(loadSettings(store)).toEqual(defaultSettings());
    saveSettings(store, { ...defaultSettings(), muted: true, locale: 'hr' });
    expect(loadSettings(store).muted).toBe(true);
    expect(loadSettings(store).locale).toBe('hr');
  });

  it('binds dual-key actions twice and pause, warp and mute once', () => {
    const codes = ACTIONS.flatMap((a) => DEFAULT_BINDINGS[a]).filter((c) => c !== '');
    expect(new Set(codes).size).toBe(codes.length);
    for (const a of ACTIONS) {
      expect(DEFAULT_BINDINGS[a][0]).not.toBe('');
      expect(DEFAULT_BINDINGS[a][1] === '').toBe(SINGLE_KEY_ACTIONS.has(a));
    }
  });

  it('turns saved keys into one per set', () => {
    const store = new VersionedStorage(new MemoryStore());
    const old = defaultSettings();
    store.write(STORAGE_KEYS.settings, {
      ...old,
      bindings: { ...old.bindings, shield: ['KeyQ'], pause: ['KeyP', 'Escape', 'Backspace'], warp: ['KeyR', 'Quote'], mute: ['KeyM', 'KeyN'] },
    });
    const loaded = loadSettings(store);
    expect(loaded.bindings.shield).toEqual(['KeyQ', DEFAULT_BINDINGS.shield[1]]);
    expect(loaded.bindings.pause).toEqual(['KeyP', '']);
    expect(loaded.bindings.warp).toEqual(['KeyR', '']);
    expect(loaded.bindings.mute).toEqual(['KeyM', '']);
    expect(loaded.adminPlay).toEqual({ indestructible: false, warp: false, killerRam: false });
  });

  it('only ever raises meta progress', () => {
    const store = new VersionedStorage(new MemoryStore());
    updateMeta(store, { level: 40, bosses: 2, endless: false });
    updateMeta(store, { level: 10, bosses: 1, endless: true });
    expect(loadMeta(store)).toEqual({ endlessUnlocked: true, bestLevel: 40, bossesDefeated: 2 });
  });
});
