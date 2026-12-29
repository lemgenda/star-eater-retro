/** Dates and names of countries and languages, in the language of the interface. */
import { getLocale } from './i18n.ts';

export const dateText = (ms: number): string => new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' }).format(new Date(ms));

export const dateTimeText = (ms: number): string =>
  new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));

export const nameOf = (type: 'region' | 'language', code: string): string => new Intl.DisplayNames([getLocale()], { type }).of(code) ?? code;
