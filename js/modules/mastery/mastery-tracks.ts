/**
 * Registry of mastery tracks by use counter. A new weapon, power or ship
 * component adds one source here; the tracker and the Hangar screen read
 * the registry and never change.
 */
import type { MasteryMilestone, MasteryTrack } from '../config/arsenal-schema.ts';
import type { GameConfig } from '../config/game-config.ts';
import { MASTERY_COUNTERS, type MasteryCounter } from '../../../shared/progress-contract.ts';

export interface MasteryTrackRef {
  /** `<owner>.<stat>`, for example `starBlaster.range`. */
  readonly id: string;
  readonly owner: string;
  readonly stat: string;
  readonly counter: MasteryCounter;
  readonly track: MasteryTrack;
  /** Whether the weapon exists in the campaign (at its start values). */
  readonly inCampaign: boolean;
}

/** Something a track's rank unlocks, with the track it watches (spec 20.5). */
export interface MilestoneRef {
  /** `<owner>.<id>`, for example `noseBeam.dualLaser`. */
  readonly key: string;
  readonly owner: string;
  readonly counter: MasteryCounter;
  readonly milestone: MasteryMilestone;
  readonly track: MasteryTrack;
}

interface MasterySource {
  readonly owner: string;
  readonly inCampaign: boolean;
  readonly tracks: (config: GameConfig) => Readonly<Record<string, MasteryTrack>>;
  readonly milestones: (config: GameConfig) => readonly MasteryMilestone[];
}

const none = (): readonly MasteryMilestone[] => [];

const SOURCES: Readonly<Record<MasteryCounter, MasterySource>> = {
  blasterShots: {
    owner: 'starBlaster',
    inCampaign: true,
    tracks: (c) => c.arsenal.starBlaster.stats,
    milestones: (c) => c.arsenal.starBlaster.milestones,
  },
  beamEnergy: {
    owner: 'noseBeam',
    inCampaign: false,
    tracks: (c) => c.arsenal.noseBeam.stats,
    milestones: (c) => c.arsenal.noseBeam.milestones,
  },
  ionPulses: {
    owner: 'ionPulse',
    inCampaign: false,
    tracks: (c) => c.arsenal.ionPulse.stats,
    milestones: (c) => c.arsenal.ionPulse.milestones,
  },
  starPowerSeconds: { owner: 'starPower', inCampaign: false, tracks: (c) => c.arsenal.starPower.stats, milestones: none },
  shieldSeconds: { owner: 'shieldCapacitor', inCampaign: false, tracks: (c) => c.arsenal.shieldCapacitor.stats, milestones: none },
  shieldRegenerated: { owner: 'shieldRegulator', inCampaign: false, tracks: (c) => c.arsenal.shieldRegulator.stats, milestones: none },
  thrustSeconds: { owner: 'rearJets', inCampaign: false, tracks: (c) => c.arsenal.rearJets.stats, milestones: none },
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
    inCampaign: source.inCampaign,
  }));
}

/** The rank milestones fed by one counter. */
export function milestonesFor(config: GameConfig, counter: MasteryCounter): MilestoneRef[] {
  const source = SOURCES[counter];
  const tracks = source.tracks(config);
  return source.milestones(config).flatMap((milestone) => {
    const track = tracks[milestone.track];
    return track === undefined ? [] : [{ key: `${source.owner}.${milestone.id}`, owner: source.owner, counter, milestone, track }];
  });
}

/** Every track, grouped by counter in registry order. */
export const masteryTracks = (config: GameConfig): MasteryTrackRef[] =>
  MASTERY_COUNTERS.flatMap((counter) => tracksFor(config, counter));
