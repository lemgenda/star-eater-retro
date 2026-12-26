import { describe, expect, it } from 'vitest';
import { readEarlySettings } from '../../js/modules/persistence/saved-settings.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { logRecords } from '../setup.ts';

describe('readEarlySettings', () => {
  it('reads the locale the versioned storage wrote', () => {
    const store = new MemoryStore();
    new VersionedStorage(store).write(STORAGE_KEYS.settings, { locale: 'hr', musicVolume: 1 });
    expect(readEarlySettings(store)).toEqual({ locale: 'hr', films: true });
  });

  it('answers the defaults for no record, another version or no locale', () => {
    const store = new MemoryStore();
    expect(readEarlySettings(store)).toEqual({ locale: null, films: true });
    store.setItem(STORAGE_KEYS.settings, JSON.stringify({ v: 2, data: { locale: 'hr' } }));
    expect(readEarlySettings(store)).toEqual({ locale: null, films: true });
    store.setItem(STORAGE_KEYS.settings, JSON.stringify({ v: 1, data: { locale: null } }));
    expect(readEarlySettings(store)).toEqual({ locale: null, films: true });
  });

  it.each([{ cutScenes: false }, { reducedMotion: true }])('plays no film with %o', (data) => {
    const store = new MemoryStore();
    new VersionedStorage(store).write(STORAGE_KEYS.settings, data);
    expect(readEarlySettings(store).films).toBe(false);
  });

  it('logs and ignores a corrupt record', () => {
    const store = new MemoryStore();
    store.setItem(STORAGE_KEYS.settings, '{"v":1,');
    expect(readEarlySettings(store)).toEqual({ locale: null, films: true });
    expect(logRecords.map((r) => r.event)).toEqual(['boot.settingsCorrupt']);
  });

  it('logs and ignores blocked storage', () => {
    const store = {
      getItem: (): string | null => {
        throw new DOMException('blocked', 'SecurityError');
      },
    };
    expect(readEarlySettings(store)).toEqual({ locale: null, films: true });
    expect(logRecords.map((r) => r.event)).toEqual(['boot.settingsUnavailable']);
  });
});
