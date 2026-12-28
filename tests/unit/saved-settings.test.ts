import { describe, expect, it } from 'vitest';
import { firstOpening, NOTHING_SAVED, readEarlySettings } from '../../js/modules/persistence/saved-settings.ts';
import { loadAccountLocale, saveAccountLocale } from '../../js/modules/accounts/account-locale.ts';
import { STORAGE_KEYS } from '../../js/modules/persistence/storage-keys.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { logRecords } from '../setup.ts';

describe('readEarlySettings', () => {
  it('reads the locale the versioned storage wrote', () => {
    const store = new MemoryStore();
    new VersionedStorage(store).write(STORAGE_KEYS.settings, { locale: 'hr', musicVolume: 1 });
    expect(readEarlySettings(store)).toEqual({ locale: 'hr', films: true, landscape: true, muted: false, accountLocale: null });
  });

  it('answers the defaults for no record, another version or no locale', () => {
    const store = new MemoryStore();
    expect(readEarlySettings(store)).toEqual(NOTHING_SAVED);
    store.setItem(STORAGE_KEYS.settings, JSON.stringify({ v: 2, data: { locale: 'hr' } }));
    expect(readEarlySettings(store)).toEqual(NOTHING_SAVED);
    store.setItem(STORAGE_KEYS.settings, JSON.stringify({ v: 1, data: { locale: null } }));
    expect(readEarlySettings(store)).toEqual({ locale: null, films: true, landscape: true, muted: false, accountLocale: null });
  });

  it.each([{ cutScenes: false }, { reducedMotion: true }])('plays no film with %o', (data) => {
    const store = new MemoryStore();
    new VersionedStorage(store).write(STORAGE_KEYS.settings, data);
    expect(readEarlySettings(store).films).toBe(false);
  });

  it('knows a muted game', () => {
    const store = new MemoryStore();
    new VersionedStorage(store).write(STORAGE_KEYS.settings, { muted: true });
    expect(readEarlySettings(store).muted).toBe(true);
  });

  it('logs and ignores a corrupt record', () => {
    const store = new MemoryStore();
    store.setItem(STORAGE_KEYS.settings, '{"v":1,');
    expect(readEarlySettings(store)).toEqual(NOTHING_SAVED);
    expect(logRecords.map((r) => r.event)).toEqual(['boot.settingsCorrupt']);
  });

  it('logs and ignores blocked storage', () => {
    const store = {
      getItem: (): string | null => {
        throw new DOMException('blocked', 'SecurityError');
      },
    };
    expect(readEarlySettings(store)).toEqual(NOTHING_SAVED);
    expect(logRecords.map((r) => r.event)).toEqual(['boot.settingsUnavailable']);
  });
});

it('knows an upright player, and asks the system about motion only while nothing is saved', () => {
  const store = new MemoryStore();
  expect(readEarlySettings(store).films).toBeNull();
  new VersionedStorage(store).write(STORAGE_KEYS.settings, { landscapeLock: false });
  expect(readEarlySettings(store)).toEqual({ locale: null, films: true, landscape: false, muted: false, accountLocale: null });
});

it('is the first page only once until the game is closed', () => {
  const session = new MemoryStore();
  expect([firstOpening(session), firstOpening(session)]).toEqual([true, false]);
  expect(firstOpening(new MemoryStore())).toBe(true);
});

it('opens the game again with each refresh the player asks for', () => {
  const session = new MemoryStore();
  expect([firstOpening(session, true), firstOpening(session, true), firstOpening(session)]).toEqual([true, true, false]);
});

it('knows the language of the account before anything else is saved', () => {
  const store = new MemoryStore();
  const storage = new VersionedStorage(store);
  expect(saveAccountLocale(storage, 'hr')).toBe(true);
  expect(saveAccountLocale(storage, 'hr')).toBe(false);
  expect(saveAccountLocale(storage, null)).toBe(false);
  expect(loadAccountLocale(storage)).toBe('hr');
  expect(readEarlySettings(store)).toEqual({ ...NOTHING_SAVED, accountLocale: 'hr' });
});
