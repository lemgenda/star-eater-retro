/**
 * The few saved settings the page needs before the game (and its schema code)
 * loads: the language of the title screen, whether the opening film plays, and
 * whether a phone is held sideways.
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
}

export const NOTHING_SAVED: EarlySettings = { locale: null, accountLocale: null, films: null, landscape: true };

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
    const { locale, cutScenes, reducedMotion, landscapeLock } = settings;
    return { locale: text(locale), accountLocale, films: cutScenes !== false && reducedMotion !== true, landscape: landscapeLock !== false };
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('boot.settingsUnavailable', errorContext(error));
    return NOTHING_SAVED;
  }
}

/** Whether this is the first page since the game was opened; from now on it is not. */
export function firstOpening(store: Pick<Storage, 'getItem' | 'setItem'>): boolean {
  if (store.getItem(OPENING_SEEN_KEY) !== null) return false;
  store.setItem(OPENING_SEEN_KEY, '1');
  return true;
}
