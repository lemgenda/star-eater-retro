/** Seasonal ship availability, evaluated in the game's Croatian calendar timezone. */
import { HOUR_MS } from './durations.ts';
const zagrebDate = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Zagreb', month: 'numeric', day: 'numeric' });

/**
 * The latest answer. The drawing code asks for every shot of every frame, and
 * the calendar is slow to ask; a day in Zagreb begins at a full UTC hour, so
 * one answer holds for its whole hour.
 */
let latest: { readonly hour: number; readonly available: boolean } | null = null;

export function isSantaShipAvailable(date: Date = new Date()): boolean {
  const hour = Math.floor(date.getTime() / HOUR_MS);
  if (latest?.hour === hour) return latest.available;
  const parts = zagrebDate.formatToParts(date);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const day = Number(parts.find((part) => part.type === 'day')?.value);
  const available = (month === 12 && day >= 15) || (month === 1 && day <= 15);
  latest = { hour, available };
  return available;
}
