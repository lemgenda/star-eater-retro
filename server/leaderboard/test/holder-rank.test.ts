import { beforeEach, describe, expect, it } from 'vitest';
import { ELITE_BADGE, type PilotRank } from '../../../shared/pilot-rank.ts';
import { emptyProgress } from '../../../shared/progress-contract.ts';
import { holderStanding } from '../src/services/holder-rank.ts';
import { harness, type Harness } from './helpers/account-harness.ts';

const YEAR_MS = 366 * 24 * 60 * 60 * 1000;

describe('the rank of the record holder', () => {
  let h: Harness;
  beforeEach(async () => {
    h = await harness();
  });

  const rank = async (now = h.deps.now()): Promise<PilotRank> => (await holderStanding(h.db, 'StarAce', now)).pilotRank;

  it('is Rookie for a name without an account', async () => {
    expect(await rank()).toBe('rookie');
  });

  it('rises with the account: campaign, Elite badge, then a year', async () => {
    await h.signUp();
    h.db.raw.run('UPDATE profiles SET public = 1');
    expect(await rank()).toBe('pilot');
    h.db.raw.run('UPDATE users SET endless_unlocked = 1');
    expect(await rank()).toBe('ace');
    h.db.raw.run('UPDATE profiles SET hangar_json = ?', [JSON.stringify({ ...emptyProgress().hangar, badges: [ELITE_BADGE] })]);
    expect(await rank()).toBe('elite');
    expect(await rank(h.deps.now() + YEAR_MS)).toBe('veteran');
  });

  it('shows no progress of a private profile', async () => {
    await h.signUp();
    h.db.raw.run('UPDATE users SET endless_unlocked = 1');
    expect(await rank()).toBe('pilot');
  });

  it('is the rank staff gave, unless the profile is private', async () => {
    await h.signUp();
    h.db.raw.run("UPDATE users SET given_rank = 'veteran'");
    expect(await rank()).toBe('pilot');
    h.db.raw.run('UPDATE profiles SET public = 1');
    expect(await rank()).toBe('veteran');
  });

  it('comes with the role, unless the profile is private', async () => {
    await h.signUp();
    h.db.raw.run('UPDATE users SET tester_since = 1');
    expect((await holderStanding(h.db, 'StarAce', h.deps.now())).pilotRole).toBeUndefined();
    h.db.raw.run('UPDATE profiles SET public = 1');
    expect((await holderStanding(h.db, 'StarAce', h.deps.now())).pilotRole).toBe('tester');
  });

  it('is Rookie when the account is banned', async () => {
    await h.signUp();
    h.db.raw.run("UPDATE users SET status = 'banned'");
    expect(await rank()).toBe('rookie');
  });
});
