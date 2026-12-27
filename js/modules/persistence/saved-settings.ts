/**
 * The few saved settings the page needs before the game (and its schema code)
 * loads: the language of the title screen, whether the opening film plays, and
 * whether a phone is held sideways.
 * The full settings schema validates the record later.
 */
import { errorContext, logger } from '../core/logger.ts';
import { OPENING_SEEN_KEY, STORAGE_KEYS, STORAGE_VERSION } from './storage-keys.ts';

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

type Store = Pick<Storage, 'getItem'>;

export interface EarlySettings {
  readonly locale: string | null;
  /** Cut scenes are on and motion is not reduced; null when the player has saved nothing yet. */
  readonly films: boolean | null;
  readonly landscape: boolean;
}

export const NOTHING_SAVED: EarlySettings = { locale: null, films: null, landscape: true };

/** What is saved; the defaults when there is nothing or it cannot be read. */
export function readEarlySettings(store: Store): EarlySettings {
  let raw: string | null;
  try {
    raw = store.getItem(STORAGE_KEYS.settings);
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('boot.settingsUnavailable', errorContext(error));
    return NOTHING_SAVED;
  }
  if (raw === null) return NOTHING_SAVED;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    logger.warning('boot.settingsCorrupt', errorContext(error));
    return NOTHING_SAVED;
  }
  if (!isRecord(json) || json['v'] !== STORAGE_VERSION || !isRecord(json['data'])) return NOTHING_SAVED;
  const { locale, cutScenes, reducedMotion, landscapeLock } = json['data'];
  return { locale: typeof locale === 'string' ? locale : null, films: cutScenes !== false && reducedMotion !== true, landscape: landscapeLock !== false };
}

/** Whether this is the first page since the game was opened; from now on it is not. */
export function firstOpening(store: Pick<Storage, 'getItem' | 'setItem'>): boolean {
  if (store.getItem(OPENING_SEEN_KEY) !== null) return false;
  store.setItem(OPENING_SEEN_KEY, '1');
  return true;
}
