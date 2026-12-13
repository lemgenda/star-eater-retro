/**
 * The saved interface language, read straight from the settings record
 * before the game (and its schema code) loads, so the title screen opens in
 * the player's language. The full settings schema validates it later.
 */
import { errorContext, logger } from '../core/logger.ts';
import { STORAGE_KEYS, STORAGE_VERSION } from './storage-keys.ts';

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === 'object' && value !== null;

/** The saved `locale` field, or null when there is none or it cannot be read. */
export function readSavedLocale(store: Pick<Storage, 'getItem'>): string | null {
  let raw: string | null;
  try {
    raw = store.getItem(STORAGE_KEYS.settings);
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
    logger.warning('boot.localeUnavailable', errorContext(error));
    return null;
  }
  if (raw === null) return null;
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    logger.warning('boot.localeCorrupt', errorContext(error));
    return null;
  }
  if (!isRecord(json) || json['v'] !== STORAGE_VERSION || !isRecord(json['data'])) return null;
  const locale = json['data']['locale'];
  return typeof locale === 'string' ? locale : null;
}
