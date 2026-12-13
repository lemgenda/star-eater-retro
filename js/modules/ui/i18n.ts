/** Locale selection and lookup (guide 8.14). */
import type { Locale } from '../../../shared/locales.ts';
import { stringsEn, type StringKey } from './strings-en.ts';
import { stringsHr } from './strings-hr.ts';


const tables: Record<Locale, Record<StringKey, string>> = { en: stringsEn, hr: stringsHr };

let current: Locale = 'en';

export function pickLocale(saved: Locale | null, languages: readonly string[]): Locale {
  if (saved !== null) return saved;
  for (const lang of languages) {
    const base = lang.toLowerCase().split('-')[0];
    if (base === 'hr') return 'hr';
    if (base === 'en') return 'en';
  }
  return 'en';
}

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
