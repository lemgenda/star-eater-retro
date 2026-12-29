import { beforeEach, describe, expect, it } from 'vitest';
import { ELITE_BADGE } from '../../shared/pilot-rank.ts';
import { OwnStanding, type OwnStandingSources } from '../../js/modules/app/own-standing.ts';
import { updateMeta } from '../../js/modules/persistence/meta-progress.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { recordBadge } from '../../js/modules/profile/hangar-profile.ts';

type Account = NonNullable<ReturnType<OwnStandingSources['account']>>;
const PLAYER: Account = { nickname: 'Nova', role: 'player', tier: 'pilot', givenRank: null };
const NOW = Date.UTC(2026, 11, 29);
const LONG_AGO = Date.UTC(2025, 0, 1);

let storage: VersionedStorage;
beforeEach(() => {
  storage = new VersionedStorage(new MemoryStore());
});

const standing = (account: Account | null, joinedAt: number | null = null): OwnStanding =>
  new OwnStanding({ storage, account: () => account, profile: () => (joinedAt === null ? null : { joinedAt }), now: () => NOW });
const finishCampaign = (): void => {
  updateMeta(storage, { level: 76, bosses: 5, endless: true });
};

describe('OwnStanding', () => {
  it('is a rookie as a guest, even with a finished campaign on the device', () => {
    finishCampaign();
    expect(standing(null).now).toEqual({ rank: 'rookie', role: null });
    expect(standing(null).campaignRewards).toBe(true);
  });

  it('climbs with the tier, the badge and the age of the account', () => {
    expect(standing(PLAYER).rank).toBe('pilot');
    const ace: Account = { ...PLAYER, tier: 'ace' };
    expect(standing(ace, LONG_AGO).rank).toBe('ace');
    recordBadge(storage, ELITE_BADGE);
    expect(standing(ace, NOW).rank).toBe('elite');
    expect(standing(ace, LONG_AGO).rank).toBe('veteran');
  });

  it('counts the campaign of this device for staff, whose tier does not tell', () => {
    const admin: Account = { ...PLAYER, role: 'admin' };
    expect(standing(admin).now).toEqual({ rank: 'pilot', role: 'admin' });
    finishCampaign();
    expect(standing(admin).rank).toBe('ace');
    expect(standing(PLAYER).rank).toBe('pilot');
  });

  it('takes the rank staff gave, with the rewards of the campaign', () => {
    expect(standing(PLAYER).campaignRewards).toBe(false);
    const given = standing({ ...PLAYER, givenRank: 'elite' });
    expect(given.rank).toBe('elite');
    expect(given.campaignRewards).toBe(true);
  });

  it('knows only its own name on the board', () => {
    const own = standing({ ...PLAYER, givenRank: 'ace' });
    expect(own.of('Nova')).toEqual({ rank: 'ace', role: 'player' });
    expect(own.of('Orion')).toEqual({ rank: 'rookie', role: null });
  });
});
