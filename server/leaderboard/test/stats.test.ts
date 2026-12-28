import { beforeEach, describe, expect, it } from 'vitest';
import { publicProfileSchema } from '../../../shared/accounts-contract.ts';
import { errorResponseSchema } from '../../../shared/leaderboard-contract.ts';
import { myStatsSchema, statsReportResultSchema, type StatsReport } from '../../../shared/stats-contract.ts';
import { daysBetween, streakDay } from '../src/accounts/streak.ts';
import { harness, type Harness } from './helpers/account-harness.ts';

let h: Harness;
const SESSION = '11111111-1111-4111-8111-111111111111';
const DAY = 86_400_000;

const errorOf = async (res: Response): Promise<string> => errorResponseSchema.parse(await res.json()).error;
const report = (activeS: number, deltas: StatsReport['deltas'], sessionId = SESSION): Promise<Response> =>
  h.call('POST', '/me/stats', { sessionId, activeS, deltas });
const myStats = async () => myStatsSchema.parse(await (await h.call('GET', '/me/stats')).json());

beforeEach(async () => {
  h = await harness();
  await h.signUp('pilot@example.com', 'Pilot');
});

describe('stat reports', () => {
  it('adds deltas and active time, and awards First Blood', async () => {
    const res = await report(10, { 'kills.total': 3, 'kills.starPower': 3, 'pickups.goldStar': 4 });
    expect(statsReportResultSchema.parse(await res.json()).earned).toEqual(['firstBlood']);
    h.deps.clock += 60_000;
    await report(50, { 'kills.total': 2 });
    const mine = await myStats();
    expect(mine.stats).toMatchObject({ 'kills.total': 5, 'pickups.goldStar': 4, 'time.active': 60 });
    expect(mine.longestSessionS).toBe(60);
    expect(mine.achievements.map((a) => a.id)).toEqual(['firstBlood']);
  });

  it('awards Test Pilot to a beta tester, who keeps it after the test', async () => {
    h.db.raw.run('UPDATE users SET tester_since = 1');
    expect((await myStats()).achievements.map((a) => a.id)).toEqual(['testPilot']);
    h.db.raw.run('UPDATE users SET tester_since = NULL');
    expect((await myStats()).achievements.map((a) => a.id)).toEqual(['testPilot']);
  });

  it('keeps the per-mode collectable and perk stats apart', async () => {
    await report(10, { 'pickups.greenStar': 2, 'campaign.pickups.greenStar': 1, 'endless.pickups.greenStar': 1, 'endless.perks.magnet': 1 });
    expect((await myStats()).stats).toMatchObject({
      'pickups.greenStar': 2,
      'campaign.pickups.greenStar': 1,
      'endless.pickups.greenStar': 1,
      'endless.perks.magnet': 1,
    });
    expect((await report(10, { 'arcade.pickups.greenStar': 1 })).status).toBe(400);
  });

  it('refuses unknown stats, more than the rate allows, and more play than time passed', async () => {
    expect((await report(10, { 'cheats.used': 1 })).status).toBe(400);
    expect(await errorOf(await report(10, { 'wins.campaign': 50 }))).toBe('implausible');
    await report(10, {});
    h.deps.clock += 30_000;
    expect(await errorOf(await report(600, {}))).toBe('implausible');
    expect(await errorOf(await report(600, {}, '22222222-2222-4222-8222-222222222222'))).toBe('implausible');
  });

  it('awards Sharpshooter only above 90% over 500 shots', async () => {
    h.deps.clock += 0;
    await report(10, {});
    h.deps.clock += 100_000;
    await report(100, { 'shots.starBlaster': 400, 'hits.starBlaster': 400 });
    expect((await myStats()).achievements.map((a) => a.id)).not.toContain('sharpshooter');
    h.deps.clock += 20_000;
    await report(20, { 'shots.starBlaster': 200, 'hits.starBlaster': 170 });
    expect((await myStats()).achievements.map((a) => a.id)).toContain('sharpshooter');
  });

  it('keeps a session to its own player', async () => {
    await report(5, {});
    h.cookie = '';
    await h.signUp('other@example.com', 'Other');
    h.deps.clock += 10_000;
    expect((await report(5, {})).status).toBe(403);
  });
});

describe('daily streak', () => {
  it('counts zone days, grows on consecutive days and resets after a gap', async () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(streakDay(Date.UTC(2026, 11, 11, 23, 30))).toBe('2026-12-12');
    expect((await myStats()).streak).toEqual({ current: 1, best: 1 });
    h.deps.clock += DAY;
    expect((await myStats()).streak).toEqual({ current: 2, best: 2 });
    h.deps.clock += 3 * DAY;
    expect((await myStats()).streak).toEqual({ current: 1, best: 2 });
  });

  it('awards Regular after 7 days', async () => {
    for (let day = 0; day < 7; day++) {
      await myStats();
      h.deps.clock += DAY;
    }
    expect((await myStats()).achievements.map((a) => a.id)).toContain('regular');
  });
});

describe('badges on the profile', () => {
  it('shows up to 3 earned badges on a public profile', async () => {
    await report(10, { 'kills.total': 1 });
    expect((await h.call('PUT', '/me/achievements/showcase', { ids: ['veteran'] })).status).toBe(422);
    expect((await h.call('PUT', '/me/achievements/showcase', { ids: ['a', 'b', 'c', 'd'] })).status).toBe(400);
    expect((await h.call('PUT', '/me/achievements/showcase', { ids: ['firstBlood'] })).status).toBe(200);
    const hidden = publicProfileSchema.parse(await (await h.call('GET', '/profiles/Pilot')).json());
    expect(hidden.stats).toBeNull();
    await h.call('PATCH', '/me/profile', { public: true });
    const shown = publicProfileSchema.parse(await (await h.call('GET', '/profiles/Pilot')).json());
    expect(shown.stats).toMatchObject({ kills: 1, activeS: 10, badges: ['firstBlood'] });
  });
});
