/**
 * The ranks on a player's name tag, shared by the game (the player's own tag)
 * and the Worker (the tag of the record holder). What a player may do follows
 * from the account's tier (accounts-contract.ts). Staff can give a rank by hand:
 * it takes the place of the earned one and unlocks the same (owner, 2026-12-26).
 */

/** The ranks of a player with an account, from lowest to highest: those staff can give. */
export const GIVEN_RANKS = ['pilot', 'ace', 'elite', 'veteran'] as const;
export type GivenRank = (typeof GIVEN_RANKS)[number];

/** From lowest to highest. */
export const PILOT_RANKS = ['rookie', ...GIVEN_RANKS] as const;
export type PilotRank = (typeof PILOT_RANKS)[number];

/** The hangar badge for every upgrade at its maximum in one Endless run (js/modules/profile/elite-ace.ts). */
export const ELITE_BADGE = 'EliteAce';

export interface RankFacts {
  readonly registered: boolean;
  readonly campaignCompleted: boolean;
  /** The player has ELITE_BADGE. */
  readonly fullyUpgraded: boolean;
  /** When the account was made; null while it is not known. */
  readonly joinedAt: number | null;
  /** The rank staff gave by hand; null is the earned one. */
  readonly given: GivenRank | null;
}

/** Whether the player gets what a finished campaign gives: earned, or by the rank staff gave. */
export const campaignRewards = (given: GivenRank | null, campaignCompleted: boolean): boolean =>
  given === null ? campaignCompleted : given !== 'pilot';

/** Each rank needs the one before it (owner, 2026-12-24). */
export function pilotRank(facts: RankFacts, now: number): PilotRank {
  if (!facts.registered) return 'rookie';
  if (facts.given !== null) return facts.given;
  if (!facts.campaignCompleted) return 'pilot';
  if (!facts.fullyUpgraded) return 'ace';
  if (facts.joinedAt === null) return 'elite';
  const anniversary = new Date(facts.joinedAt);
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
  return now > anniversary.getTime() ? 'veteran' : 'elite';
}
