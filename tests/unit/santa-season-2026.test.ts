import { describe, expect, it } from 'vitest';
import {
  isSantaEventActive,
  isSantaIdentityTokenAvailable,
  maySantaPlay,
  nextSantaLivesResetAt,
  santaPeakAt,
  santaDayAt,
  santaPresentRarityAt,
  santaSkillAt,
  SANTA_2026,
} from '../../shared/santa-season-2026.ts';
import { isSantaShipAvailable } from '../../shared/seasonal-ships.ts';

const local = (value: string): number => Date.parse(value);

describe('Santa Season 2026/27 calendar (Europe/Zagreb)', () => {
  it('uses a start-inclusive, end-exclusive event window', () => {
    expect(isSantaEventActive(SANTA_2026.startsAt - 1)).toBe(false);
    expect(isSantaEventActive(SANTA_2026.startsAt)).toBe(true);
    expect(isSantaEventActive(SANTA_2026.endsAt - 1)).toBe(true);
    expect(isSantaEventActive(SANTA_2026.endsAt)).toBe(false);
  });

  it('opens and closes together with the seasonal Santa ship', () => {
    for (const edge of [SANTA_2026.startsAt, SANTA_2026.endsAt]) {
      for (const now of [edge - 1, edge]) expect(isSantaShipAvailable(new Date(now))).toBe(isSantaEventActive(now));
    }
  });

  it('ramps Present rarity down to 2, holds it, then ramps to 10', () => {
    expect(santaPresentRarityAt(SANTA_2026.startsAt)).toBe(8);
    expect(santaPresentRarityAt(SANTA_2026.presentsRarityFloorStartsAt)).toBe(2);
    expect(santaPresentRarityAt(SANTA_2026.presentsRarityFloorEndsAt)).toBe(2);
    expect(santaPresentRarityAt(SANTA_2026.lastChanceStartsAt - 1)).toBeCloseTo(10, 1);
    expect(santaPresentRarityAt(SANTA_2026.lastChanceStartsAt)).toBe(1);
    expect(santaPresentRarityAt(SANTA_2026.endsAt)).toBeNull();
  });

  it('activates the Clean Identity Token at Dec 31 23:59 local time', () => {
    expect(isSantaIdentityTokenAvailable(SANTA_2026.identityTokenStartsAt - 1)).toBe(false);
    expect(isSantaIdentityTokenAvailable(SANTA_2026.identityTokenStartsAt)).toBe(true);
  });

  it('marks the two exact peak windows', () => {
    expect(santaPeakAt(local('2026-12-25T00:00:00+01:00'))).toBe('christmas');
    expect(santaPeakAt(local('2026-12-26T00:00:00+01:00'))).toBeNull();
    expect(santaPeakAt(local('2027-01-01T11:59:59+01:00'))).toBe('new-year');
    expect(santaPeakAt(local('2027-01-01T12:00:00+01:00'))).toBeNull();
  });

  it('resets lives at the next Zagreb midnight', () => {
    expect(nextSantaLivesResetAt(local('2026-12-22T16:30:00+01:00'))).toBe(
      local('2026-12-23T00:00:00+01:00'),
    );
  });
});

describe('skill of the day (owner, 2026-12-26)', () => {
  const noon = (day: string): number => Date.parse(`${day}T11:00:00+01:00`);

  it.each([
    ['2026-12-15', 1], ['2026-12-16', 2], ['2026-12-24', 10], ['2026-12-25', 10],
    ['2026-12-26', 9], ['2026-12-27', 9], ['2026-12-28', 8], ['2026-12-31', 7],
    ['2027-01-01', 10], ['2027-01-02', 6], ['2027-01-03', 5], ['2027-01-04', 5],
    ['2027-01-05', 4], ['2027-01-08', 3], ['2027-01-10', 2], ['2027-01-11', 1], ['2027-01-15', 1],
  ])('is right on %s', (day, level) => {
    expect(santaSkillAt(noon(day))).toBe(level);
  });

  it('falls from 10 to 6 at noon on New Year', () => {
    expect(santaSkillAt(Date.parse('2027-01-01T11:59:59+01:00'))).toBe(10);
    expect(santaSkillAt(Date.parse('2027-01-01T12:00:00+01:00'))).toBe(6);
  });

  it('counts days from midnight in Zagreb', () => {
    expect(santaDayAt(Date.parse('2026-12-15T00:00:00+01:00'))).toBe(0);
    expect(santaDayAt(Date.parse('2026-12-15T23:59:59+01:00'))).toBe(0);
    expect(santaDayAt(Date.parse('2026-12-16T00:00:00+01:00'))).toBe(1);
  });

  it('lets only staff in while the event is closed to players', () => {
    expect(['player', 'moderator', 'admin'].map((r) => maySantaPlay(r as 'player' | 'moderator' | 'admin', 'staff'))).toEqual([false, true, true]);
    expect(maySantaPlay('player', 'everyone')).toBe(true);
  });
});
