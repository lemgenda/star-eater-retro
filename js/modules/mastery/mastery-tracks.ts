/**
 * Registry of mastery tracks by use counter. A new weapon or power adds one
 * source here; the tracker and the Hangar screen read the registry and
 * never change.
 */
import type { MasteryTrack } from '../config/arsenal-schema.ts';
import type { GameConfig } from '../config/game-config.ts';
import { MASTERY_COUNTERS, type MasteryCounter } from '../../../shared/progress-contract.ts';
import { usesForRank } from './mastery-curve.ts';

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

/** A badge for reaching a number of uses that grows no stat (the Dual Laser, at a rank of a track). */
export interface MasteryMilestone {
  readonly id: string;
  readonly badge: string;
  readonly milestone: number;
}

interface MasterySource {
  readonly owner: string;
  readonly inCampaign: boolean;
  readonly tracks: (config: GameConfig) => Readonly<Record<string, MasteryTrack>>;
  readonly milestones: (config: GameConfig) => readonly Omit<MasteryMilestone, 'id'>[];
}

const SOURCES: Readonly<Record<MasteryCounter, MasterySource>> = {
  blasterShots: { owner: 'starBlaster', inCampaign: true, tracks: (c) => c.arsenal.starBlaster.stats, milestones: () => [] },
  beamEnergy: {
    owner: 'noseBeam',
    inCampaign: false,
    tracks: (c) => c.arsenal.noseBeam.stats,
    milestones: (c) => {
      const dual = c.arsenal.noseBeam.dualLaser;
      return [{ badge: dual.badge, milestone: usesForRank(c.arsenal.noseBeam.stats[dual.track], dual.rank) }];
    },
  },
  ionPulses: { owner: 'ionPulse', inCampaign: false, tracks: (c) => c.arsenal.ionPulse.stats, milestones: () => [] },
  starPowerSeconds: { owner: 'starPower', inCampaign: false, tracks: (c) => c.arsenal.starPower.stats, milestones: () => [] },
  shieldSeconds: { owner: 'capacitor', inCampaign: false, tracks: (c) => c.arsenal.capacitor.stats, milestones: () => [] },
  shieldRegained: { owner: 'regulator', inCampaign: false, tracks: (c) => c.arsenal.regulator.stats, milestones: () => [] },
  thrustSeconds: { owner: 'rearJets', inCampaign: false, tracks: (c) => c.arsenal.rearJets.stats, milestones: () => [] },
};

/** The stat-free milestones fed by one counter. */
export function milestonesFor(config: GameConfig, counter: MasteryCounter): MasteryMilestone[] {
  const source = SOURCES[counter];
  return source.milestones(config).map((m) => ({ ...m, id: `${source.owner}.${m.badge}` }));
}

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

/** Every track, grouped by counter in registry order. */
export const masteryTracks = (config: GameConfig): MasteryTrackRef[] =>
  MASTERY_COUNTERS.flatMap((counter) => tracksFor(config, counter));
