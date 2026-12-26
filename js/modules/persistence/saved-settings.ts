/**
 * The few saved settings the page needs before the game (and its schema code)
 * loads: the language of the title screen, and whether the opening film plays.
 * The full settings schema validates the record later.
 */
import { errorContext, logger } from '../core/logger.ts';
import { STORAGE_KEYS, STORAGE_VERSION } from './storage-keys.ts';

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

type Store = Pick<Storage, 'getItem'>;

export interface EarlySettings {
  readonly locale: string | null;
  /** Cut scenes are on and motion is not reduced. */
  readonly films: boolean;
}

const NOTHING_SAVED: EarlySettings = { locale: null, films: true };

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
  const { locale, cutScenes, reducedMotion } = json['data'];
  return { locale: typeof locale === 'string' ? locale : null, films: cutScenes !== false && reducedMotion !== true };
}
