/**
 * The Hangar screen (design Section 6 and 7): every mastery track with its
 * campaign value, its current Endless value, its best value at the
 * milestone, its rank of 10 (spec 20.6), progress with the uses still
 * needed, and the badge, read from the Endless run's hangar view.
 */
import type { GameConfig } from '../config/game-config.ts';
import { MASTERY_RANKS } from '../config/arsenal-schema.ts';
import { masteryFraction, masteryRank, masteryValue } from '../mastery/mastery-curve.ts';
import { masteryTracks, milestonesFor, type MasteryMilestone, type MasteryTrackRef } from '../mastery/mastery-tracks.ts';
import type { HangarProfile } from '../profile/hangar-profile.ts';
import { byId, make, setText } from './dom.ts';
import { getLocale, isStringKey, t } from './i18n.ts';

/** Unit and precision per stat; a stat not listed shows a plain number. */
const STAT_FORMAT: Readonly<Record<string, { readonly unit: string; readonly digits: number; readonly scale?: number }>> = {
  range: { unit: 'px', digits: 0 },
  fireInterval: { unit: 's', digits: 2 },
  bulletSpeed: { unit: 'px/s', digits: 0 },
  damage: { unit: 'HP', digits: 0 },
  width: { unit: 'px', digits: 0 },
  energyUse: { unit: '/s', digits: 1 },
  overheatChance: { unit: '%', digits: 0, scale: 100 },
  duration: { unit: 's', digits: 1 },
  cooldown: { unit: 's', digits: 1 },
  damagePerSecond: { unit: 'HP/s', digits: 0 },
  radius: { unit: 'px', digits: 0 },
  auraRadius: { unit: 'px', digits: 0 },
  reachSpeed: { unit: 'px/s', digits: 0 },
  expansionSpeed: { unit: 'px/s', digits: 0 },
  push: { unit: 'px', digits: 0 },
  shieldCapacity: { unit: 'HP', digits: 0 },
  shieldRegen: { unit: 'HP/s', digits: 1 },
  speedFactor: { unit: 'x', digits: 2 },
};

/** "3 / 10": a track's rank of the ten. */
const rankText = (rank: number): string => `${rank.toString()} / ${MASTERY_RANKS.toString()}`;

export class HangarModal {
  readonly dialog = byId('dlg-hangar', HTMLDialogElement);
  readonly #summary = byId('hangar-summary', HTMLElement);
  readonly #tables = byId('hangar-tables', HTMLElement);
  readonly #config: GameConfig;
  readonly #profile: () => HangarProfile;

  constructor(config: GameConfig, profile: () => HangarProfile) {
    this.#config = config;
    this.#profile = profile;
  }

  render(): void {
    const profile = this.#profile();
    const count = new Intl.NumberFormat(getLocale());
    setText(
      this.#summary,
      t('hangar.summary', {
        badges: profile.badges.length.toString(),
        magazine: count.format(profile.magazineCapacity),
        energy: count.format(profile.energyCapacity),
      }),
    );
    const owners = new Map<string, MasteryTrackRef[]>();
    for (const ref of masteryTracks(this.#config)) owners.set(ref.owner, [...(owners.get(ref.owner) ?? []), ref]);
    this.#tables.replaceChildren(...[...owners].map(([owner, refs]) => this.#table(owner, refs, profile)));
  }

  #value(stat: string, value: number): string {
    const format = STAT_FORMAT[stat];
    const digits = format?.digits ?? 0;
    const shown = value * (format?.scale ?? 1);
    const text = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(shown);
    return format === undefined ? text : `${text} ${format.unit}`;
  }

  #label(key: string, params: Readonly<Record<string, string>> = {}): string {
    return isStringKey(key) ? t(key, params) : key;
  }

  #table(owner: string, refs: readonly MasteryTrackRef[], profile: HangarProfile): HTMLElement {
    const count = new Intl.NumberFormat(getLocale());
    const exponent = this.#config.arsenal.masteryExponent;
    const uses = profile.counters[refs[0]?.counter ?? 'blasterShots'];
    const table = make('table', undefined, 'score-table hangar-table');
    const usesText = this.#label(`hangar.uses.${owner}`, { uses: count.format(uses) });
    table.append(make('caption', `${this.#label(`hangar.owner.${owner}`)}: ${usesText}`));
    const head = make('tr');
    for (const key of ['hangar.stat', 'hangar.campaign', 'hangar.endless', 'hangar.best', 'hangar.rank', 'hangar.progress', 'hangar.badge'] as const) {
      const th = make('th', t(key));
      th.scope = 'col';
      head.append(th);
    }
    table.append(make('thead'), make('tbody'));
    table.tHead?.append(head);
    for (const ref of refs) {
      const n = profile.counters[ref.counter];
      const percent = Math.floor(masteryFraction(ref.track, n, 1) * 100);
      const badge = ref.track.badge;
      const earned = badge !== undefined && profile.badges.includes(badge);
      const name = make('th', this.#label(`hangar.stat.${ref.stat}`));
      name.scope = 'row';
      const progress = make('td', this.#progress(n, ref.track.milestone, percent), 'num');
      const badgeCell = make('td', badge === undefined ? '-' : `${badge}: ${t(earned ? 'hangar.earned' : 'hangar.locked')}`);
      if (earned) badgeCell.classList.add('badge-earned');
      const row = make('tr');
      row.append(
        name,
        make('td', ref.inCampaign ? this.#value(ref.stat, ref.track.start) : '-', 'num'),
        make('td', this.#value(ref.stat, masteryValue(ref.track, n, exponent)), 'num'),
        make('td', this.#value(ref.stat, ref.track.best), 'num'),
        make('td', rankText(masteryRank(ref.track, n)), 'num'),
        progress,
        badgeCell,
      );
      table.tBodies[0]?.append(row);
    }
    const counter = refs[0]?.counter;
    if (counter !== undefined) for (const ms of milestonesFor(this.#config, counter)) table.tBodies[0]?.append(this.#milestoneRow(ms, uses, profile));
    return table;
  }

  /** Uses toward the milestone, its share, and the uses still needed until it is reached. */
  #progress(uses: number, milestone: number, percent: number): string {
    const count = new Intl.NumberFormat(getLocale());
    const shown = `${count.format(Math.min(uses, milestone))} / ${count.format(milestone)} (${percent.toString()}%)`;
    const left = Math.ceil(milestone - uses);
    return left > 0 ? `${shown}, ${t('hangar.toGo', { uses: count.format(left) })}` : shown;
  }

  /** A badge that grows no stat, such as the Dual Laser. */
  #milestoneRow(ms: MasteryMilestone, uses: number, profile: HangarProfile): HTMLElement {
    const earned = profile.badges.includes(ms.badge);
    const name = make('th', this.#label(`hangar.milestone.${ms.badge}`));
    name.scope = 'row';
    const percent = Math.floor(Math.min(1, uses / ms.milestone) * 100);
    const badgeCell = make('td', `${ms.badge}: ${t(earned ? 'hangar.earned' : 'hangar.locked')}`);
    if (earned) badgeCell.classList.add('badge-earned');
    const row = make('tr');
    row.append(
      name,
      make('td', '-', 'num'),
      make('td', t(earned ? 'hangar.earned' : 'hangar.locked'), 'num'),
      make('td', '-', 'num'),
      make('td', '-', 'num'),
      make('td', this.#progress(uses, ms.milestone, percent), 'num'),
      badgeCell,
    );
    return row;
  }
}
