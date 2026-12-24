/**
 * The ranks on a player's name tag, shared by the game (the player's own tag)
 * and the Worker (the tag of the record holder). A rank is for display; what a
 * player may do follows from the account's tier (accounts-contract.ts).
 */

/** From lowest to highest. */
export const PILOT_RANKS = ['rookie', 'pilot', 'ace', 'elite', 'veteran'] as const;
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
}

/** Each rank needs the one before it (owner, 2026-12-24). */
export function pilotRank(facts: RankFacts, now: number): PilotRank {
  if (!facts.registered) return 'rookie';
  if (!facts.campaignCompleted) return 'pilot';
  if (!facts.fullyUpgraded) return 'ace';
  if (facts.joinedAt === null) return 'elite';
  const anniversary = new Date(facts.joinedAt);
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
  return now > anniversary.getTime() ? 'veteran' : 'elite';
}
