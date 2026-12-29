/** Rank and role of whoever plays on this device: a guest, or the account signed in. */
import type { Me, Profile } from '../../../shared/accounts-contract.ts';
import { campaignRewards, ELITE_BADGE, pilotRank, type PilotRank } from '../../../shared/pilot-rank.ts';
import { isStaffRole } from '../../../shared/roles.ts';
import { loadMeta } from '../persistence/meta-progress.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { loadProfile } from '../profile/hangar-profile.ts';
import type { Standing } from '../ui/pilot-tag.ts';

export interface OwnStandingSources {
  readonly storage: StoragePort;
  readonly account: () => Pick<Me, 'nickname' | 'role' | 'tier' | 'givenRank'> | null;
  readonly profile: () => Pick<Profile, 'joinedAt'> | null;
  readonly now: () => number;
}

const ROOKIE: Standing = { rank: 'rookie', role: null };

export class OwnStanding {
  readonly #from: OwnStandingSources;

  constructor(from: OwnStandingSources) {
    this.#from = from;
  }

  /** Whether the player gets what a finished campaign gives: earned, or by the rank staff gave. */
  get campaignRewards(): boolean {
    return campaignRewards(this.#from.account()?.givenRank ?? null, loadMeta(this.#from.storage).endlessUnlocked);
  }

  get rank(): PilotRank {
    const { storage } = this.#from;
    const account = this.#from.account();
    return pilotRank(
      {
        registered: account !== null,
        // Staff tiers do not say whether the campaign is done; this device's synced progress does.
        campaignCompleted: account?.tier === 'ace' || (account !== null && isStaffRole(account.role) && loadMeta(storage).endlessUnlocked),
        fullyUpgraded: loadProfile(storage).badges.includes(ELITE_BADGE),
        joinedAt: this.#from.profile()?.joinedAt ?? null,
        given: account?.givenRank ?? null,
      },
      this.#from.now(),
    );
  }

  get now(): Standing {
    return { rank: this.rank, role: this.#from.account()?.role ?? null };
  }

  /** The standing of a name on the board, as far as this device knows it. */
  of(name: string): Standing {
    return name === this.#from.account()?.nickname ? this.now : ROOKIE;
  }
}
