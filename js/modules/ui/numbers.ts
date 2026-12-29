/** Numbers in the language of the interface, with its separators. */
import { getLocale } from './i18n.ts';

const formatters = new Map<string, Intl.NumberFormat>();

export function formatNumber(value: number, digits = 0): string {
  const locale = getLocale();
  const key = `${locale} ${digits.toString()}`;
  let formatter = formatters.get(key);
  if (formatter === undefined) {
    formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: digits });
    formatters.set(key, formatter);
  }
  return formatter.format(value);
}
