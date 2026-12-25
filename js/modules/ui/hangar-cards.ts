/**
 * The information cards of the Futuristic hangar. Each part of the ship has
 * its mastery tracks, the milestones they unlock and its components (spec
 * 20.3 and 20.5), one card each, read from the registries of the game.
 */
import type { ComponentId } from '../config/endless-schema.ts';
import type { GameConfig } from '../config/game-config.ts';
import { valueAt, type ComponentLevels } from '../endless/components.ts';
import { masteryFraction, masteryRank, masteryValue } from '../mastery/mastery-curve.ts';
import { milestonesFor, tracksFor, type MasteryTrackRef, type MilestoneRef } from '../mastery/mastery-tracks.ts';
import type { MasteryCounter } from '../../../shared/progress-contract.ts';
import type { HangarSnapshot } from '../world/types.ts';
import { dataLabel, formatNumber, statText } from './hangar-numbers.ts';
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

const NOTHING = '-';

const progress = (uses: number, goal: number): string => `${formatNumber(Math.min(uses, goal))} / ${formatNumber(goal)}`;
const percentOf = (uses: number, goal: number): number => Math.floor(Math.min(1, uses / goal) * 100);
const badgeState = (earned: boolean): string => t(earned ? 'hangar.earned' : 'hangar.locked');

function trackCard(config: GameConfig, profile: HangarSnapshot, ref: MasteryTrackRef): HangarCard {
  const { track, stat } = ref;
  const { masteryExponent, masteryRanks } = config.arsenal;
  const uses = profile.counters[ref.counter];
  const earned = track.badge !== undefined && profile.badges.includes(track.badge);
  return {
    title: dataLabel(`hangar.stat.${stat}`),
    percent: Math.floor(masteryFraction(track, uses, 1) * 100),
    rows: [
      { label: t('hangar.campaign'), value: ref.inCampaign ? statText(stat, track.start) : NOTHING },
      { label: t('hangar.endless'), value: statText(stat, masteryValue(track, uses, masteryExponent)) },
      { label: t('hangar.rank'), value: `${masteryRank(track, uses, masteryRanks).toString()} / ${masteryRanks.toString()}` },
      { label: t('hangar.best'), value: statText(stat, track.best) },
      { label: t('hangar.progress'), value: progress(uses, track.milestone) },
      { label: t('hangar.badge'), value: track.badge === undefined ? NOTHING : `${track.badge}: ${badgeState(earned)}`, earned },
    ],
  };
}

function milestoneCard(config: GameConfig, profile: HangarSnapshot, ref: MilestoneRef): HangarCard {
  const { milestone, track } = ref;
  const ranks = config.arsenal.masteryRanks;
  const uses = profile.counters[ref.counter];
  const goal = (track.milestone * milestone.rank) / ranks;
  const { badge } = milestone;
  const earned = masteryRank(track, uses, ranks) >= milestone.rank || (badge !== undefined && profile.badges.includes(badge));
  return {
    title: dataLabel(`hangar.milestone.${milestone.id}`),
    percent: percentOf(uses, goal),
    rows: [
      { label: t('bay.unlocksAt'), value: `${dataLabel(`hangar.stat.${milestone.track}`)}, ${t('hangar.rank').toLowerCase()} ${milestone.rank.toString()}` },
      { label: t('hangar.progress'), value: progress(uses, goal) },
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
      // Components are collected in Survival only; the campaign ship has none.
      { label: t('hangar.campaign'), value: NOTHING },
      { label: t('hangar.endless'), value: text(valueAt(def, level)) },
      { label: t('bay.level'), value: `${level.toString()} / ${def.steps.toString()}` },
      { label: t('hangar.best'), value: text(valueAt(def, def.steps)) },
    ],
  };
}

export function hangarCards(config: GameConfig, profile: HangarSnapshot, levels: ComponentLevels, part: HangarPart): HangarCard[] {
  const { counters, components } = SOURCES[part];
  const mastery = counters.flatMap((counter) => [
    ...tracksFor(config, counter).map((ref) => trackCard(config, profile, ref)),
    ...milestonesFor(config, counter).map((ref) => milestoneCard(config, profile, ref)),
  ]);
  return [...mastery, ...components.map((id) => componentCard(config, levels, id))];
}
