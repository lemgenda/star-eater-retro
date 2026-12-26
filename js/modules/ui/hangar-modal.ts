/**
 * The Hangar screen (design Section 6 and 7, spec 20.5): every mastery
 * track with its campaign value, its current Endless value, its rank (1
 * to 10), its best value at the goal, progress with the uses still
 * needed, and the badge; then the milestones each rank unlocks. Read from
 * the current Endless run and the badges earned (spec 20.2).
 */
import type { GameConfig } from '../config/game-config.ts';
import { masteryFraction, masteryRank, masteryValue } from '../mastery/mastery-curve.ts';
import { masteryTracks, milestonesFor, type MasteryTrackRef, type MilestoneRef } from '../mastery/mastery-tracks.ts';
import type { HangarSnapshot } from '../world/types.ts';
import { byId, make, setText } from './dom.ts';
import { dataLabel, formatNumber, statText } from './hangar-numbers.ts';
import { t } from './i18n.ts';

export class HangarModal {
  readonly dialog = byId('dlg-hangar', HTMLDialogElement);
  readonly #summary = byId('hangar-summary', HTMLElement);
  readonly #tables = byId('hangar-tables', HTMLElement);
  readonly #config: GameConfig;
  readonly #profile: () => HangarSnapshot;
  #renderGeneration = 0;

  constructor(config: GameConfig, profile: () => HangarSnapshot) {
    this.#config = config;
    this.#profile = profile;
  }

  render(): void {
    const generation = ++this.#renderGeneration;
    const profile = this.#profile();
    this.#renderSummary(profile);
    this.#tables.replaceChildren(...[...this.#owners()].map(([owner, refs]) => this.#table(owner, refs, profile)));
    this.#renderGeneration = generation;
  }

  /** Open the dialog first, then render one owner section per frame. */
  async renderAsync(): Promise<void> {
    const generation = ++this.#renderGeneration;
    const profile = this.#profile();
    this.#renderSummary(profile);
    this.#tables.replaceChildren();
    for (const [owner, refs] of this.#owners()) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => {
        resolve();
      }));
      if (generation !== this.#renderGeneration) return;
      this.#tables.append(this.#table(owner, refs, profile));
    }
  }

  #renderSummary(profile: HangarSnapshot): void {
    setText(
      this.#summary,
      t('hangar.summary', {
        badges: profile.badges.length.toString(),
        magazine: formatNumber(profile.magazineCapacity),
        energy: formatNumber(profile.energyCapacity),
      }),
    );
  }

  #owners(): Map<string, MasteryTrackRef[]> {
    const owners = new Map<string, MasteryTrackRef[]>();
    for (const ref of masteryTracks(this.#config)) {
      const refs = owners.get(ref.owner);
      if (refs === undefined) owners.set(ref.owner, [ref]);
      else refs.push(ref);
    }
    return owners;
  }

  #table(owner: string, refs: readonly MasteryTrackRef[], profile: HangarSnapshot): HTMLElement {
    const uses = profile.counters[refs[0]?.counter ?? 'blasterShots'];
    const section = make('section', undefined, 'hangar-section');
    const head = make('div', undefined, 'hangar-section-head');
    head.dataset['entry'] = '';
    head.append(
      make('h3', dataLabel(`hangar.owner.${owner}`), 'hangar-section-title'),
      make('p', dataLabel(`hangar.uses.${owner}`, { uses: formatNumber(uses) }), 'hangar-section-uses'),
    );
    section.append(head);
    const tracks = make('div', undefined, 'hangar-track-grid');
    section.append(tracks);

    const exponent = this.#config.arsenal.masteryExponent;
    for (const ref of refs) {
      const n = profile.counters[ref.counter];
      const percent = Math.floor(masteryFraction(ref.track, n, 1) * 100);
      const badge = ref.track.badge;
      const earned = badge !== undefined && profile.badges.includes(badge);
      const card = make('article', undefined, 'hangar-track');
      card.dataset['entry'] = '';
      card.append(make('h4', dataLabel(`hangar.stat.${ref.stat}`), 'hangar-track-title'));
      const metrics = make('dl', undefined, 'hangar-metrics');
      const values: readonly [string, string, boolean?][] = [
        ['hangar.campaign', ref.inCampaign ? statText(ref.stat, ref.track.start) : '-'],
        ['hangar.endless', statText(ref.stat, masteryValue(ref.track, n, exponent))],
        ['hangar.rank', this.#rank(ref, n)],
        ['hangar.best', statText(ref.stat, ref.track.best)],
        ['hangar.progress', this.#progress(n, ref.track.milestone, percent)],
        ['hangar.badge', badge === undefined ? '-' : `${badge}: ${t(earned ? 'hangar.earned' : 'hangar.locked')}`, earned],
      ];
      for (const [label, value, highlighted] of values) {
        metrics.append(make('dt', dataLabel(label)), make('dd', value, highlighted ? 'badge-earned' : undefined));
      }
      card.append(metrics);
      tracks.append(card);
    }

    const counter = refs[0]?.counter;
    const milestones = counter === undefined ? [] : milestonesFor(this.#config, counter);
    if (milestones.length > 0) {
      const list = make('ul', undefined, 'hangar-milestones');
      for (const milestone of milestones) list.append(this.#milestoneCard(milestone, uses, profile));
      section.append(list);
    }
    return section;
  }

  #rank(ref: Pick<MasteryTrackRef, 'track'>, uses: number): string {
    const ranks = this.#config.arsenal.masteryRanks;
    return `${masteryRank(ref.track, uses, ranks).toString()} / ${ranks.toString()}`;
  }

  /** Uses toward the milestone, its share, and the uses still needed until it is reached. */
  #progress(uses: number, milestone: number, percent: number): string {
    const shown = `${formatNumber(Math.min(uses, milestone))} / ${formatNumber(milestone)} (${percent.toString()}%)`;
    const left = Math.ceil(milestone - uses);
    return left > 0 ? `${shown}, ${t('hangar.toGo', { uses: formatNumber(left) })}` : shown;
  }

  /** A readable milestone card, separate from the mastery stat cards. */
  #milestoneCard(ref: MilestoneRef, uses: number, profile: HangarSnapshot): HTMLElement {
    const ms = ref.milestone;
    const ranks = this.#config.arsenal.masteryRanks;
    const badge = ms.badge;
    const reached = masteryRank(ref.track, uses, ranks) >= ms.rank || (badge !== undefined && profile.badges.includes(badge));
    const goal = (ref.track.milestone * ms.rank) / ranks;
    const percent = Math.floor(Math.min(1, uses / goal) * 100);
    const card = make('li', undefined, 'hangar-milestone');
    card.dataset['entry'] = '';
    const status = t(reached ? 'hangar.earned' : 'hangar.locked');
    card.append(
      make('h4', dataLabel(`hangar.milestone.${ms.id}`)),
      make('p', dataLabel('hangar.milestone.at', { track: dataLabel(`hangar.stat.${ms.track}`), rank: ms.rank.toString() }), 'hangar-milestone-rank'),
      make('p', this.#progress(uses, goal, percent), 'hangar-milestone-progress'),
      make('p', badge === undefined ? status : `${badge}: ${status}`, reached ? 'badge-earned' : 'hangar-milestone-status'),
    );
    return card;
  }
}
