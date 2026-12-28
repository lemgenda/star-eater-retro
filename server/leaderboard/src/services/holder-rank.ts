/**
 * Rank and role of the player at the top of a board. Most scores carry only a
 * name, so the account is found by its nickname. A private profile shows no
 * progress (docs/accounts-design.md), so its rank stops at Pilot and
 * its role stays out.
 */
import * as z from 'zod';
import { ELITE_BADGE, GIVEN_RANKS, pilotRank, type PilotRank } from '../../../../shared/pilot-rank.ts';
import { ROLES, type Role } from '../../../../shared/roles.ts';
import { loadProgress } from '../accounts/cloud-progress.ts';
import { roleOf } from '../accounts/users.ts';
import type { SqlDatabase } from '../env.ts';

const rowSchema = z.object({
  id: z.string(),
  endless_unlocked: z.number().int(),
  given_rank: z.enum(GIVEN_RANKS).nullable(),
  created_at: z.number().int(),
  public: z.number().int(),
  role: z.enum(ROLES),
  tester_since: z.number().int().nullable(),
});

export interface HolderStanding {
  readonly pilotRank: PilotRank;
  readonly pilotRole?: Role;
}

export async function holderStanding(db: SqlDatabase, name: string, now: number): Promise<HolderStanding> {
  const raw = await db
    .prepare(
      'SELECT u.id, u.endless_unlocked, u.given_rank, u.created_at, u.role, u.tester_since, p.public FROM users u JOIN profiles p ON p.user_id = u.id ' +
        "WHERE u.nickname = ? AND u.status = 'active'",
    )
    .bind(name)
    .first();
  if (raw === null) return { pilotRank: 'rookie' };
  const row = rowSchema.parse(raw);
  const open = row.public === 1;
  const badges = open ? (await loadProgress(db, row.id)).hangar.badges : [];
  const rank = pilotRank(
    {
      registered: true,
      campaignCompleted: open && row.endless_unlocked === 1,
      fullyUpgraded: badges.includes(ELITE_BADGE),
      joinedAt: row.created_at,
      given: open ? row.given_rank : null,
    },
    now,
  );
  return open ? { pilotRank: rank, pilotRole: roleOf(row) } : { pilotRank: rank };
}
