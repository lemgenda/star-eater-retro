/**
 * Authoritative 2026/27 Santa event calendar and time-varying spawn rules.
 * The rules behind it are in docs/events/santa-season-2026.md.
 * All boundaries use Europe/Zagreb local time (CET, UTC+01:00).
 */
import { isStaffRole, type Role } from './roles.ts';
import { DAY_MS } from './durations.ts';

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
  /** The Red Rocket of the campaign, which Survival has not. */
  extraLifeRarity: 7,
  /** The Santa Life, the rarer second way to a life. */
  santaLifeRarity: 8,
  startLives: 3,
  maxStoredIdentityTokens: 1,
} as const;

/** The season in stored rows. */
export const SANTA_SEASON = 'santa-2026';

/** Who may play: every player with an account (owner, 2026-12-27). */
const SANTA_ACCESS: 'staff' | 'everyone' = 'everyone';

/** Whether an account of `role` may play and is invited. */
export const maySantaPlay = (role: Role, access: 'staff' | 'everyone' = SANTA_ACCESS): boolean =>
  access === 'everyone' || isStaffRole(role);

/** Skill level of each day from 15 December (owner, 2026-12-26); the two peaks are at level 10 whatever it says. */
const SKILL_BY_DAY = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1, 1, 1, 1, 1] as const;
const SKILL_MAX = 10;

/** Day of the season in Zagreb, 0 on 15 December; the whole season is in winter time. */
export const santaDayAt = (now: number): number => Math.floor((now - SANTA_2026.startsAt) / DAY_MS);

/** Skill level of the Santa ship, 1 to 10. */
export const santaSkillAt = (now: number): number => (santaPeakAt(now) === null ? (SKILL_BY_DAY[santaDayAt(now)] ?? 1) : SKILL_MAX);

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
  return at(`${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T00:00:00+01:00`) + DAY_MS;
}
