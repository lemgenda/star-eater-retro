/**
 * The few saved settings the page needs before the game (and its schema code)
 * loads: the language of the title screen, whether the opening film plays,
 * whether a phone is held sideways, and whether the game is muted.
 * The full settings schema validates the record later.
 */
import { errorContext, logger } from '../core/logger.ts';
import { OPENING_SEEN_KEY, STORAGE_KEYS, STORAGE_VERSION, type StorageKey } from './storage-keys.ts';

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

type Store = Pick<Storage, 'getItem'>;

export interface EarlySettings {
  readonly locale: string | null;
  /** The language of the account last signed in here. */
  readonly accountLocale: string | null;
  /** Cut scenes are on and motion is not reduced; null when the player has saved nothing yet. */
  readonly films: boolean | null;
  readonly landscape: boolean;
  readonly muted: boolean;
}

export const NOTHING_SAVED: EarlySettings = { locale: null, accountLocale: null, films: null, landscape: true, muted: false };

/** The content of a versioned record; null without one, or when it cannot be read. */
function savedData(store: Store, key: StorageKey): unknown {
  const raw = store.getItem(key);
  if (raw === null) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    logger.warning('boot.settingsCorrupt', { key, ...errorContext(error) });
    return null;
  }
  return isRecord(json) && json['v'] === STORAGE_VERSION ? json['data'] : null;
}

const text = (value: unknown): string | null => (typeof value === 'string' ? value : null);

/** What is saved; the defaults when there is nothing or it cannot be read. */
export function readEarlySettings(store: Store): EarlySettings {
  try {
    const settings = savedData(store, STORAGE_KEYS.settings);
    const accountLocale = text(savedData(store, STORAGE_KEYS.accountLocale));
    if (!isRecord(settings)) return { ...NOTHING_SAVED, accountLocale };
    const { locale, cutScenes, reducedMotion, landscapeLock, muted } = settings;
    return { locale: text(locale), accountLocale, films: cutScenes !== false && reducedMotion !== true, landscape: landscapeLock !== false, muted: muted === true };
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('boot.settingsUnavailable', errorContext(error));
    return NOTHING_SAVED;
  }
}

/** Whether the player has already said to go on on a device the game was not tested on. */
export function untestedAccepted(store: Store): boolean {
  return savedData(store, STORAGE_KEYS.untestedDevice) === true;
}

export function acceptUntested(store: Pick<Storage, 'setItem'>): void {
  store.setItem(STORAGE_KEYS.untestedDevice, JSON.stringify({ v: STORAGE_VERSION, data: true }));
}

/**
 * Whether this page opens the game: the first one in its tab, or one the player
 * asked for again (`refreshed`). From now on the tab has had its first page.
 */
export function firstOpening(store: Pick<Storage, 'getItem' | 'setItem'>, refreshed = false): boolean {
  if (store.getItem(OPENING_SEEN_KEY) !== null) return refreshed;
  store.setItem(OPENING_SEEN_KEY, '1');
  return true;
}
