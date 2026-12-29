/**
 * Statistics and achievements in the profile window (design Sections 8
 * and 9, phase G): the main numbers with the daily streak, and a page with
 * every badge. Pressing an earned badge puts it on the public profile or takes
 * it off, up to 3; hidden ones stay masked until earned. The words of the
 * badge in hand stand below the grid.
 */
import { ACHIEVEMENTS, SHOWCASE_MAX, type MyStats } from '../../../shared/stats-contract.ts';
import type { StatsApi } from '../accounts/stats-api.ts';
import { errorContext, logger } from '../core/logger.ts';
import { achievementDesc, achievementName } from './achievement-text.ts';
import { byId, make, setText } from './dom.ts';
import { t } from './i18n.ts';
import { formatNumber } from './numbers.ts';
import { detach } from '../core/detach.ts';

const badgeUrls = import.meta.glob<string>('../../../assets/images/badge-icons/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});
const badgeUrl = (icon: string): string => {
  const assetName = icon.replace(/^achievement-/u, '');
  return badgeUrls[`../../../assets/images/badge-icons/${assetName}.svg`] ?? '';
};

/** Whole hours and minutes, for play time; under an hour only the minutes. */
export function duration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours === 0 ? t('stats.minutes', { minutes }) : t('stats.duration', { hours, minutes: minutes % 60 });
}

/** The number rows of the panel: label and value, in order. */
export function statRows(mine: MyStats): [string, string][] {
  const s = mine.stats;
  const shots = s['shots.starBlaster'] ?? 0;
  const hits = s['hits.starBlaster'] ?? 0;
  const bosses = Object.entries(s)
    .filter(([k]) => k.startsWith('bosses.'))
    .reduce((sum, [, v]) => sum + v, 0);
  return [
    [t('stats.kills'), formatNumber(s['kills.total'] ?? 0)],
    [t('stats.time'), duration(s['time.active'] ?? 0)],
    [t('stats.longest'), duration(mine.longestSessionS)],
    [t('stats.accuracy'), shots === 0 ? t('stats.none') : t('stats.accuracyValue', { percent: Math.round((hits / shots) * 100), shots: formatNumber(shots) })],
    [t('stats.bosses'), formatNumber(bosses)],
    [t('stats.deaths'), formatNumber(s['deaths'] ?? 0)],
    [t('stats.sectors'), formatNumber(s['sectors.cleared'] ?? 0)],
  ];
}

export class StatsPanel {
  readonly #api: StatsApi;
  readonly #status = byId('stats-status', HTMLElement);
  readonly #list = byId('stats-list', HTMLElement);
  readonly #badges = byId('stats-badges', HTMLUListElement);
  readonly #picked = byId('stats-picked', HTMLElement);
  readonly #text = byId('stats-badge-text', HTMLElement);
  readonly #error = byId('stats-badges-error', HTMLElement);

  constructor(api: StatsApi) {
    this.#api = api;
  }

  /** Load and draw the account's statistics; failures show in the panel. */
  async load(): Promise<void> {
    setText(this.#status, t('stats.loading'));
    setText(this.#error, '');
    try {
      this.render(await this.#api.mine());
      setText(this.#status, '');
    } catch (error) {
      logger.warning('stats.loadFailed', errorContext(error));
      setText(this.#status, t('stats.failed'));
    }
  }

  render(mine: MyStats): void {
    setText(byId('stats-streak', HTMLElement), t('stats.streak', { current: mine.streak.current, best: mine.streak.best }));
    const rows = statRows(mine).map(([label, value]) => {
      const tile = make('div');
      tile.append(make('dt', label), make('dd', value));
      return tile;
    });
    this.#list.replaceChildren(...rows);
    const earned = new Map(mine.achievements.map((a) => [a.id, a]));
    this.#badges.replaceChildren(
      ...ACHIEVEMENTS.map((def) => {
        const got = earned.get(def.id);
        const masked = def.hidden && got === undefined;
        const words = masked ? t('stats.hiddenBadge') : `${achievementName(def.id)}: ${achievementDesc(def.id)}`;
        const li = make('li');
        li.append(this.#badge(def.id, badgeUrl(def.icon), words, got === undefined ? null : got.showcased));
        return li;
      }),
    );
    setText(this.#picked, t('stats.badgesNote', { earned: ACHIEVEMENTS.filter((def) => earned.has(def.id)).length, total: ACHIEVEMENTS.length }));
    setText(this.#text, '');
  }

  /** `showcased` is null for a badge not yet earned: it can be read but not chosen. */
  #badge(id: string, picture: string, words: string, showcased: boolean | null): HTMLButtonElement {
    const button = make('button', undefined, 'holo-badge');
    button.type = 'button';
    button.value = id;
    button.setAttribute('aria-label', words);
    if (showcased === null) button.setAttribute('aria-disabled', 'true');
    else button.setAttribute('aria-pressed', String(showcased));
    const img = make('img');
    img.src = picture;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = 40;
    img.height = 40;
    // Modern draws a coloured medal around the picture (css/components/badges-modern.css).
    const medal = make('span', undefined, 'badge-medal');
    medal.append(img);
    button.append(medal);
    for (const event of ['focus', 'pointerenter', 'click']) {
      button.addEventListener(event, () => {
        setText(this.#text, words);
      });
    }
    button.addEventListener('click', () => {
      if (showcased !== null) detach(this.#toggle(button), 'stats.showcaseRejected');
    });
    return button;
  }

  /** Put a badge on the public profile or take it off. */
  async #toggle(button: HTMLButtonElement): Promise<void> {
    const before = button.getAttribute('aria-pressed') === 'true';
    button.setAttribute('aria-pressed', String(!before));
    const ids = [...this.#badges.querySelectorAll<HTMLButtonElement>('[aria-pressed="true"]')].map((b) => b.value);
    if (ids.length > SHOWCASE_MAX) {
      button.setAttribute('aria-pressed', String(before));
      setText(this.#error, t('stats.showcaseTooMany'));
      return;
    }
    try {
      await this.#api.showcase(ids);
      setText(this.#error, t('stats.showcaseSaved'));
    } catch (error) {
      logger.warning('stats.showcaseFailed', errorContext(error));
      button.setAttribute('aria-pressed', String(before));
      setText(this.#error, t('stats.showcaseFailed'));
    }
  }
}
