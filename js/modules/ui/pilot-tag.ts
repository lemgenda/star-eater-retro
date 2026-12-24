/**
 * The player's name in the HUD, on the plate of their rank
 * (css/components/hud-futuristic.css). Only Futuristic shows it. A rank is
 * for display; what a player may do follows from the account's tier.
 */
import { byId, setText } from './dom.ts';

/** From lowest to highest; each has its plate in assets/images/styles/futuristic/hud/hud-elements/. */
export type PilotRank = 'rookie' | 'pilot' | 'ace' | 'elite' | 'veteran';

export interface RankFacts {
  readonly registered: boolean;
  readonly campaignCompleted: boolean;
  /** Every upgrade was at its maximum in one Endless run (profile/elite-ace.ts). */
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

export function showPilotTag(name: string, rank: PilotRank): void {
  byId('hud-pilot-item', HTMLElement).dataset['rank'] = rank;
  setText(byId('hud-pilot', HTMLElement), name);
}
