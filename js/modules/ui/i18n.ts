/** Locale selection and lookup (guide 8.14). */
import type { Locale } from '../../../shared/locales.ts';
import { stringsEn, type StringKey } from './strings-en.ts';
import { stringsHr } from './strings-hr.ts';

const tables: Record<Locale, Record<StringKey, string>> = { en: stringsEn, hr: stringsHr };

let current: Locale = 'en';

/** Time zones of Croatia, Serbia, Bosnia and Herzegovina, and Montenegro, where the game starts in Croatian (owner, 2026-12-27). */
const CROATIAN_ZONES: ReadonlySet<string> = new Set(['Europe/Zagreb', 'Europe/Belgrade', 'Europe/Sarajevo', 'Europe/Podgorica']);

export interface LocaleHints {
  /** Chosen in Settings on this device. */
  readonly device: Locale | null;
  /** Kept with the account last signed in here. */
  readonly account: Locale | null;
  readonly timeZone: string;
  readonly languages: readonly string[];
}

/** The language on show: a choice of the player first, then the place, then the browser. */
export function pickLocale({ device, account, timeZone, languages }: LocaleHints): Locale {
  const chosen = device ?? account;
  if (chosen !== null) return chosen;
  if (CROATIAN_ZONES.has(timeZone)) return 'hr';
  for (const lang of languages) {
    const base = lang.toLowerCase().split('-')[0];
    if (base === 'hr') return 'hr';
    if (base === 'en') return 'en';
  }
  return 'en';
}

/** What this browser says about itself; nothing of it leaves the device. */
export const browserHints = (): Pick<LocaleHints, 'timeZone' | 'languages'> => ({
  timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
  languages: navigator.languages,
});

export const getLocale = (): Locale => current;

export function setLocale(locale: Locale): void {
  current = locale;
}

export function t(key: StringKey, params: Readonly<Record<string, string | number>> = {}): string {
  const template = tables[current][key];
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

export const isStringKey = (value: string): value is StringKey => value in stringsEn;
