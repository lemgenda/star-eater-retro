/**
 * The Hangar screen (design Section 6 and 7): every mastery track with its
 * campaign value, its current Endless value, progress toward the milestone
 * and the badge, read from the hangar profile.
 */
import type { GameConfig } from '../config/game-config.ts';
import { masteryFraction, masteryValue } from '../mastery/mastery-curve.ts';
import { masteryTracks, type MasteryTrackRef } from '../mastery/mastery-tracks.ts';
import type { HangarProfile } from '../profile/hangar-profile.ts';
import { byId, make, setText } from './dom.ts';
import { getLocale, isStringKey, t } from './i18n.ts';

/** Unit and precision per stat; a stat not listed shows a plain number. */
const STAT_FORMAT: Readonly<Record<string, { readonly unit: string; readonly digits: number }>> = {
  range: { unit: 'px', digits: 0 },
  fireInterval: { unit: 's', digits: 2 },
  bulletSpeed: { unit: 'px/s', digits: 0 },
  damage: { unit: 'HP', digits: 0 },
};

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
      }),
    );
    const owners = new Map<string, MasteryTrackRef[]>();
    for (const ref of masteryTracks(this.#config)) owners.set(ref.owner, [...(owners.get(ref.owner) ?? []), ref]);
    this.#tables.replaceChildren(...[...owners].map(([owner, refs]) => this.#table(owner, refs, profile)));
  }

  #value(stat: string, value: number): string {
    const format = STAT_FORMAT[stat];
    const digits = format?.digits ?? 0;
    const text = new Intl.NumberFormat(getLocale(), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value);
    return format === undefined ? text : `${text} ${format.unit}`;
  }

  #label(key: string): string {
    return isStringKey(key) ? t(key) : key;
  }

  #table(owner: string, refs: readonly MasteryTrackRef[], profile: HangarProfile): HTMLElement {
    const count = new Intl.NumberFormat(getLocale());
    const exponent = this.#config.arsenal.masteryExponent;
    const uses = profile.counters[refs[0]?.counter ?? 'blasterShots'];
    const table = make('table', undefined, 'score-table hangar-table');
    table.append(make('caption', `${this.#label(`hangar.owner.${owner}`)}: ${t('hangar.uses', { uses: count.format(uses) })}`));
    const head = make('tr');
    for (const key of ['hangar.stat', 'hangar.campaign', 'hangar.endless', 'hangar.progress', 'hangar.badge'] as const) {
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
      const progress = make('td', `${count.format(Math.min(n, ref.track.milestone))} / ${count.format(ref.track.milestone)} (${percent.toString()}%)`, 'num');
      const badgeCell = make('td', badge === undefined ? '-' : `${badge}: ${t(earned ? 'hangar.earned' : 'hangar.locked')}`);
      if (earned) badgeCell.classList.add('badge-earned');
      const row = make('tr');
      row.append(
        name,
        make('td', this.#value(ref.stat, ref.track.start), 'num'),
        make('td', this.#value(ref.stat, masteryValue(ref.track, n, exponent)), 'num'),
        progress,
        badgeCell,
      );
      table.tBodies[0]?.append(row);
    }
    return table;
  }
}
