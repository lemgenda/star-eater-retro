/**
 * Authoritative 2026/27 Santa event calendar and time-varying spawn rules.
 * Planned, not built: no game code reads it yet (docs/events/santa-season-2026.md).
 * All boundaries use Europe/Zagreb local time (CET, UTC+01:00).
 */
const SANTA_EVENT_TIME_ZONE = 'Europe/Zagreb';

const at = (value: string): number => Date.parse(value);

export const SANTA_2026 = {
  startsAt: at('2026-12-15T00:00:00+01:00'),
  christmasPeakStartsAt: at('2026-12-25T00:00:00+01:00'),
  christmasPeakEndsAt: at('2026-12-26T00:00:00+01:00'),
  newYearPeakStartsAt: at('2027-01-01T00:00:00+01:00'),
  newYearPeakEndsAt: at('2027-01-01T12:00:00+01:00'),
  presentsRarityFloorStartsAt: at('2026-12-23T23:59:00+01:00'),
  presentsRarityFloorEndsAt: at('2027-01-02T23:59:00+01:00'),
  identityTokenStartsAt: at('2026-12-31T23:59:00+01:00'),
  lastChanceStartsAt: at('2027-01-15T21:00:00+01:00'),
  endsAt: at('2027-01-16T00:00:00+01:00'),
  finalPresentRarityRampStartsAt: at('2027-01-03T00:00:00+01:00'),
  presentsRarityFloor: 2,
  presentsRarityAtStart: 8,
  presentsRarityAtEnd: 10,
  lastChancePresentRarity: 1,
  identityTokenRarity: 7,
  maxStoredIdentityTokens: 1,
} as const;

const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * clamp01(t);
const progress = (now: number, start: number, end: number): number => (now - start) / (end - start);

/** Event window is start-inclusive and end-exclusive. */
export function isSantaEventActive(now = Date.now()): boolean {
  return now >= SANTA_2026.startsAt && now < SANTA_2026.endsAt;
}

/** Present rarity follows the authored seasonal curve; null means disabled. */
export function santaPresentRarityAt(now = Date.now()): number | null {
  const s = SANTA_2026;
  if (!isSantaEventActive(now)) return null;
  if (now >= s.lastChanceStartsAt) return s.lastChancePresentRarity;
  if (now < s.presentsRarityFloorStartsAt) {
    return lerp(s.presentsRarityAtStart, s.presentsRarityFloor, progress(now, s.startsAt, s.presentsRarityFloorStartsAt));
  }
  if (now <= s.presentsRarityFloorEndsAt) return s.presentsRarityFloor;
  return lerp(s.presentsRarityFloor, s.presentsRarityAtEnd, progress(now, s.finalPresentRarityRampStartsAt, s.lastChanceStartsAt));
}

/** Clean Identity Token becomes eligible at Dec 31 23:59 local time. */
export function isSantaIdentityTokenAvailable(now = Date.now()): boolean {
  return isSantaEventActive(now) && now >= SANTA_2026.identityTokenStartsAt;
}

/** Peak play windows are start-inclusive and end-exclusive. */
export function santaPeakAt(now = Date.now()): 'christmas' | 'new-year' | null {
  const s = SANTA_2026;
  if (now >= s.christmasPeakStartsAt && now < s.christmasPeakEndsAt) return 'christmas';
  if (now >= s.newYearPeakStartsAt && now < s.newYearPeakEndsAt) return 'new-year';
  return null;
}

/** Daily Santa life reset is at local midnight, not 23:59. */
export function nextSantaLivesResetAt(now = Date.now()): number {
  const date = new Date(now);
  const local = new Intl.DateTimeFormat('en-CA', {
    timeZone: SANTA_EVENT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  const [year, month, day] = local.split('-').map(Number);
  return at(`${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T00:00:00+01:00`) + 24 * 60 * 60 * 1000;
}
