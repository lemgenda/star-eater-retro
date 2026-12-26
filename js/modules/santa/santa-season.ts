/**
 * What the season gives a Santa Adventure run (docs/events/santa-season-2026.md).
 * The server reads the calendar and sends these values; the simulation only
 * uses them, so it stays free of clocks.
 */
export interface SantaSeason {
  /** Level of every skill today, 1 to 10. */
  readonly skill: number;
  /** Rarity of the Present; null while none may appear. */
  readonly presentRarity: number | null;
  /** Rarity of the nickname token; null while none may appear for this player. */
  readonly nickTokenRarity: number | null;
}

/** The player's own part: what the server keeps between visits. */
export interface SantaEntry extends SantaSeason {
  readonly lives: number;
  readonly presents: number;
}
