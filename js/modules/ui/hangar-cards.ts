/**
 * The information cards of the Futuristic hangar. Each part of the ship has
 * its mastery tracks, the milestones they unlock and its components (spec
 * 20.3 and 20.5), one card each, read from the registries of the game.
 */
import type { ComponentId } from '../config/endless-schema.ts';
import type { GameConfig } from '../config/game-config.ts';
import { valueAt, type ComponentLevels } from '../endless/components.ts';
import { masteryRank, masteryValue, usesForRank } from '../mastery/mastery-curve.ts';
import { milestonesFor, tracksFor, type MasteryTrackRef, type MilestoneRef } from '../mastery/mastery-tracks.ts';
import type { MasteryCounter } from '../../../shared/progress-contract.ts';
import type { HangarSnapshot } from '../world/types.ts';
import { dataLabel, percentOf, progressText, statText } from './hangar-numbers.ts';
import { formatNumber } from './numbers.ts';
import { t } from './i18n.ts';

export const HANGAR_PARTS = ['hull', 'shield', 'engines', 'blasters', 'lasers', 'ion'] as const;
export type HangarPart = (typeof HANGAR_PARTS)[number];

interface CardRow {
  readonly label: string;
  readonly value: string;
  /** An earned badge or milestone. */
  readonly earned?: boolean;
}

export interface HangarCard {
  readonly title: string;
  readonly rows: readonly CardRow[];
  /** How far the value has come, 0 to 100. */
  readonly percent: number;
}

/** What each part of the ship shows: the counters its weapons and powers grow with, and its components. */
const SOURCES: Readonly<Record<HangarPart, { readonly counters: readonly MasteryCounter[]; readonly components: readonly ComponentId[] }>> = {
  hull: { counters: [], components: ['structuralIntegrity', 'armourPlating'] },
  shield: { counters: ['shieldSeconds', 'shieldRegenerated'], components: ['shieldGenerators'] },
  engines: { counters: ['thrustSeconds'], components: ['maneuveringThrusters'] },
  blasters: { counters: ['blasterShots'], components: ['ammoMagazine'] },
  lasers: { counters: ['beamEnergy'], components: ['energyCell'] },
  ion: { counters: ['ionPulses', 'starPowerSeconds'], components: [] },
};

const COMPONENT_TEXT: Readonly<Record<ComponentId, (value: number) => string>> = {
  structuralIntegrity: (value) => `${formatNumber(value)} HP`,
  armourPlating: (value) => formatNumber(value, 1),
  shieldGenerators: (value) => formatNumber(value, 1),
  maneuveringThrusters: (value) => `${formatNumber(value * 100)} %`,
  ammoMagazine: (value) => formatNumber(value),
  energyCell: (value) => formatNumber(value),
};

/** What makes the values of a part grow, or why they stand still. */
export function growthNote(config: GameConfig, profile: HangarSnapshot, part: HangarPart, testing: boolean): string {
  if (testing) return t('hangar.counts.testing');
  if (part === 'lasers' && !profile.alienLaser) {
    return t('hangar.counts.noLaser', { level: config.arsenal.noseBeam.unlock.structuralIntegrityLevel });
  }
  // The lasers and what is collected for the hull exist in Survival only.
  return t(part === 'lasers' || part === 'hull' ? 'hangar.counts.survival' : 'hangar.counts');
}

const badgeState = (earned: boolean): string => t(earned ? 'hangar.earned' : 'hangar.locked');

const usesOf = (config: GameConfig, profile: HangarSnapshot, ref: MasteryTrackRef | MilestoneRef, lent: number | null): number =>
  lent === null ? profile.counters[ref.counter] : usesForRank(ref.track, lent, config.arsenal.masteryRanks, config.arsenal.masteryRankExponent);

function trackCard(config: GameConfig, profile: HangarSnapshot, ref: MasteryTrackRef, uses: number): HangarCard {
  const { track, stat } = ref;
  const { masteryExponent, masteryRankExponent, masteryRanks } = config.arsenal;
  const rank = masteryRank(track, uses, masteryRanks, masteryRankExponent);
  const earned = track.badge !== undefined && profile.badges.includes(track.badge);
  const from = usesForRank(track, rank, masteryRanks, masteryRankExponent);
  const to = rank >= masteryRanks ? track.milestone : usesForRank(track, rank + 1, masteryRanks, masteryRankExponent);
  const percent = rank >= masteryRanks ? 100 : percentOf(Math.max(0, uses - from), Math.max(1, to - from));
  return {
    title: dataLabel(`hangar.stat.${stat}`),
    percent,
    rows: [
      ...(ref.inCampaign ? [{ label: t('hangar.campaign'), value: statText(stat, track.start) }] : []),
      { label: t('bay.now'), value: statText(stat, masteryValue(track, uses, masteryExponent)) },
      { label: t('hangar.best'), value: statText(stat, track.best) },
      { label: t('hangar.rank'), value: `${rank.toString()} / ${masteryRanks.toString()}` },
      { label: t('hangar.progress'), value: progressText(uses, track.milestone) },
      ...(track.badge === undefined ? [] : [{ label: track.badge, value: badgeState(earned), earned }]),
    ],
  };
}

function milestoneCard(config: GameConfig, profile: HangarSnapshot, ref: MilestoneRef, uses: number): HangarCard {
  const { milestone, track } = ref;
  const { masteryRanks: ranks, masteryRankExponent } = config.arsenal;
  const goal = usesForRank(track, milestone.rank, ranks, masteryRankExponent);
  const { badge } = milestone;
  const earned = masteryRank(track, uses, ranks, masteryRankExponent) >= milestone.rank || (badge !== undefined && profile.badges.includes(badge));
  return {
    title: dataLabel(`hangar.milestone.${milestone.id}`),
    percent: percentOf(uses, goal),
    rows: [
      { label: t('bay.unlocksAt'), value: `${dataLabel(`hangar.stat.${milestone.track}`)}, ${t('hangar.rank').toLowerCase()} ${milestone.rank.toString()}` },
      { label: t('hangar.progress'), value: progressText(uses, goal) },
      { label: badge ?? t('bay.status'), value: badgeState(earned), earned },
    ],
  };
}

function componentCard(config: GameConfig, levels: ComponentLevels, id: ComponentId): HangarCard {
  const def = config.endless.components[id];
  const level = Math.min(def.steps, levels[id]);
  const text = COMPONENT_TEXT[id];
  return {
    title: t(`component.${id}`),
    percent: percentOf(level, def.steps),
    rows: [
      // Components are collected in Survival only, so there is no campaign value.
      { label: t('bay.now'), value: text(valueAt(def, level)) },
      { label: t('bay.level'), value: `${level.toString()} / ${def.steps.toString()}` },
      { label: t('hangar.best'), value: text(valueAt(def, def.steps)) },
    ],
  };
}

/** `lent`: the level of a test ship, whose tracks stand at that rank whatever the player used. */
export function hangarCards(config: GameConfig, profile: HangarSnapshot, levels: ComponentLevels, part: HangarPart, lent: number | null = null): HangarCard[] {
  const { counters, components } = SOURCES[part];
  const mastery = counters.flatMap((counter) => [
    ...tracksFor(config, counter).map((ref) => trackCard(config, profile, ref, usesOf(config, profile, ref, lent))),
    ...milestonesFor(config, counter).map((ref) => milestoneCard(config, profile, ref, usesOf(config, profile, ref, lent))),
  ]);
  return [...mastery, ...components.map((id) => componentCard(config, levels, id))];
}
