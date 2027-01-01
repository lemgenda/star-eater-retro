/**
 * What a Santa Adventure run can have found so far (docs/events/santa-season-2026.md,
 * "Fair Play"). The server sees no play, only reports; so it counts the time
 * in which reports come, and lets the season grow no faster than the spawn
 * cooldowns of that time.
 */
import gameJson from '../../../../data/game.json' with { type: 'json' };
import { rarityTiming } from '../../../../shared/rarity.ts';
import { SANTA_2026, santaPresentRarityAt } from '../../../../shared/santa-season-2026.ts';

/** A longer silence counts for no more than this: the game reports each Present, hit, life and level. */
const SILENCE_MAX_MS = 10 * 60_000;

export interface SantaCredit {
  /** The most Presents of the season up to `seenAt`. */
  readonly presents: number;
  /** Lives that may still be found. */
  readonly lives: number;
  readonly seenAt: number;
}

const cooldownOf = (rarity: number): number => rarityTiming(gameJson.collectables, rarity).cooldown;
const presentsPerSecond = (now: number): number => {
  const rarity = santaPresentRarityAt(now);
  return rarity === null ? 0 : 1 / cooldownOf(rarity);
};

/** Lives come from two items, each with a cooldown of its own. */
const livesPerSecond = 1 / cooldownOf(SANTA_2026.extraLifeRarity) + 1 / cooldownOf(SANTA_2026.santaLifeRarity);

/** The credit at `now`. Where the rarity changed since the last report, the more common one counts. */
export function creditAt(credit: SantaCredit, now: number): SantaCredit {
  const seconds = Math.max(0, Math.min(SILENCE_MAX_MS, now - credit.seenAt)) / 1000;
  return {
    presents: credit.presents + seconds * Math.max(presentsPerSecond(credit.seenAt), presentsPerSecond(now)),
    lives: Math.min(gameJson.player.maxLives, credit.lives + seconds * livesPerSecond),
    seenAt: now,
  };
}
