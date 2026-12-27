/**
 * The language of the account last signed in here, kept so that the start
 * screen of the next visit has it before the account answers. It counts only
 * while no language is chosen on this device (`pickLocale`).
 */
import * as z from 'zod';
import { LOCALES, type Locale } from '../../../shared/locales.ts';
import { STORAGE_KEYS } from '../persistence/storage-keys.ts';
import type { StoragePort } from '../persistence/storage-port.ts';

export const loadAccountLocale = (storage: StoragePort): Locale | null => storage.read(STORAGE_KEYS.accountLocale, z.enum(LOCALES));

/** Keeps it for the next visit; signing out keeps the language that is on show. Whether it changed. */
export function saveAccountLocale(storage: StoragePort, locale: Locale | null): boolean {
  if (locale === null || locale === loadAccountLocale(storage)) return false;
  storage.write(STORAGE_KEYS.accountLocale, locale);
  return true;
}
