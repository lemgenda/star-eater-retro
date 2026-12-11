/**
 * Registry of mastery tracks by use counter. A new weapon or power adds one
 * source here; the tracker and the Hangar screen read the registry and
 * never change.
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';
import type { GameConfig } from '../config/game-config.ts';
import { MASTERY_COUNTERS, type MasteryCounter } from '../world/types.ts';

export interface MasteryTrackRef {
  /** `<owner>.<stat>`, for example `starBlaster.range`. */
  readonly id: string;
  readonly owner: string;
  readonly stat: string;
  readonly counter: MasteryCounter;
  readonly track: MasteryTrack;
}

interface MasterySource {
  readonly owner: string;
  readonly tracks: (config: GameConfig) => Readonly<Record<string, MasteryTrack>>;
}

const SOURCES: Readonly<Record<MasteryCounter, MasterySource>> = {
  blasterShots: { owner: 'starBlaster', tracks: (c) => c.arsenal.starBlaster.stats },
};

/** The tracks fed by one counter. */
export function tracksFor(config: GameConfig, counter: MasteryCounter): MasteryTrackRef[] {
  const source = SOURCES[counter];
  return Object.entries(source.tracks(config)).map(([stat, track]) => ({
    id: `${source.owner}.${stat}`,
    owner: source.owner,
    stat,
    counter,
    track,
  }));
}

/** Every track, grouped by counter in registry order. */
export const masteryTracks = (config: GameConfig): MasteryTrackRef[] =>
  MASTERY_COUNTERS.flatMap((counter) => tracksFor(config, counter));
