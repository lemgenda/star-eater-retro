import { describe, expect, it } from 'vitest';
import { readSavedLocale } from '../../js/modules/persistence/saved-locale.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { logRecords } from '../setup.ts';

describe('readSavedLocale', () => {
  it('reads the locale the versioned storage wrote', () => {
    const store = new MemoryStore();
    new VersionedStorage(store).write(STORAGE_KEYS.settings, { locale: 'hr', musicVolume: 1 });
    expect(readSavedLocale(store)).toBe('hr');
  });

  it('answers null for no record, another version or no locale', () => {
    const store = new MemoryStore();
    expect(readSavedLocale(store)).toBeNull();
    store.setItem(STORAGE_KEYS.settings, JSON.stringify({ v: 2, data: { locale: 'hr' } }));
    expect(readSavedLocale(store)).toBeNull();
    store.setItem(STORAGE_KEYS.settings, JSON.stringify({ v: 1, data: { locale: null } }));
    expect(readSavedLocale(store)).toBeNull();
  });

  it('logs and ignores a corrupt record', () => {
    const store = new MemoryStore();
    store.setItem(STORAGE_KEYS.settings, '{"v":1,');
    expect(readSavedLocale(store)).toBeNull();
    expect(logRecords.map((r) => r.event)).toEqual(['boot.localeCorrupt']);
  });

  it('logs and ignores blocked storage', () => {
    const store = {
      getItem: (): string | null => {
        throw new DOMException('blocked', 'SecurityError');
      },
    };
    expect(readSavedLocale(store)).toBeNull();
    expect(logRecords.map((r) => r.event)).toEqual(['boot.localeUnavailable']);
  });
});
