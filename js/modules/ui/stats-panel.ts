/**
 * Statistics and achievements in the profile dialog (design Sections 8
 * and 9, phase G): the daily streak, the main numbers and the achievements,
 * of which up to 3 earned badges show on the public profile. The panel lists
 * those; a button opens the whole list, where hidden ones stay masked until
 * earned and the choice is made.
 */
import { ACHIEVEMENTS, SHOWCASE_MAX, type MyStats } from '../../../shared/stats-contract.ts';
import type { StatsApi } from '../accounts/stats-api.ts';
import { errorContext, logger } from '../core/logger.ts';
import { achievementDesc, achievementName } from './achievement-text.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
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

/** Whole hours and minutes, for play time. */
export function duration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return t('stats.duration', { hours: Math.floor(minutes / 60), minutes: minutes % 60 });
}

/** The number rows of the panel: label and value, in order. */
function statRows(mine: MyStats): [string, string][] {
  const s = mine.stats;
  const shots = s['shots.starBlaster'] ?? 0;
  const hits = s['hits.starBlaster'] ?? 0;
  const bosses = Object.entries(s)
    .filter(([k]) => k.startsWith('bosses.'))
    .reduce((sum, [, v]) => sum + v, 0);
  return [
    [t('stats.kills'), String(s['kills.total'] ?? 0)],
    [t('stats.time'), duration(s['time.active'] ?? 0)],
    [t('stats.longest'), duration(mine.longestSessionS)],
    [t('stats.accuracy'), shots === 0 ? t('stats.none') : t('stats.accuracyValue', { percent: Math.round((hits / shots) * 100), shots })],
    [t('stats.bosses'), String(bosses)],
    [t('stats.deaths'), String(s['deaths'] ?? 0)],
    [t('stats.sectors'), String(s['sectors.cleared'] ?? 0)],
  ];
}

export class StatsPanel {
  readonly #api: StatsApi;
  readonly #status = byId('stats-status', HTMLElement);
  readonly #list = byId('stats-list', HTMLElement);
  readonly #badges = byId('stats-badges', HTMLUListElement);
  readonly #toggle = byId('stats-badges-toggle', HTMLButtonElement);
  readonly #error = byId('stats-badges-error', HTMLElement);
  #earned = 0;
  /** The whole list is open, not only the badges chosen for the profile. */
  #all = false;

  constructor(api: StatsApi) {
    this.#api = api;
    this.#toggle.addEventListener('click', () => {
      this.#showBadges(!this.#all);
    });
    this.#badges.addEventListener('change', (event) => {
      if (event.target instanceof HTMLInputElement) detach(this.#saveShowcase(event.target), 'stats.showcaseRejected');
    });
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
    const rows = statRows(mine).flatMap(([label, value]) => {
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      return [dt, dd];
    });
    this.#list.replaceChildren(...rows);
    const earned = new Map(mine.achievements.map((a) => [a.id, a]));
    this.#badges.replaceChildren(
      ...ACHIEVEMENTS.map((def) => {
        const got = earned.get(def.id);
        const masked = def.hidden && got === undefined;
        const li = document.createElement('li');
        li.dataset['badge'] = def.id;
        li.className = got === undefined ? 'badge badge-card badge-locked' : 'badge badge-card badge-earned';
        const img = document.createElement('img');
        img.src = badgeUrl(def.icon);
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.width = 48;
        img.height = 48;
        // Modern draws a coloured medal around the picture (css/components/badges-modern.css).
        const medal = document.createElement('span');
        medal.className = 'badge-card-medal';
        medal.append(img);
        const label = document.createElement('label');
        label.className = 'badge-card-label';
        const box = document.createElement('input');
        box.className = 'badge-card-select';
        box.type = 'checkbox';
        box.value = def.id;
        box.disabled = got === undefined;
        box.checked = got?.showcased === true;
        img.className = 'badge-card-icon';
        const name = document.createElement('strong');
        name.className = 'badge-card-name';
        name.textContent = masked ? t('stats.hiddenBadge') : achievementName(def.id);
        const desc = document.createElement('small');
        desc.className = 'badge-card-description';
        desc.textContent = masked ? '' : achievementDesc(def.id);
        label.append(box, medal, name, desc);
        li.append(label);
        return li;
      }),
    );
    this.#earned = ACHIEVEMENTS.filter((def) => earned.has(def.id)).length;
    this.#toggle.hidden = false;
    this.#showBadges(false);
  }

  /** List every achievement, or only the badges chosen for the profile. */
  #showBadges(all: boolean): void {
    for (const li of this.#badges.children) {
      if (li instanceof HTMLLIElement) li.hidden = !all && li.querySelector('input:checked') === null;
    }
    this.#all = all;
    setText(this.#toggle, all ? t('stats.showChosen') : t('stats.showAll', { earned: this.#earned, total: ACHIEVEMENTS.length }));
  }

  async #saveShowcase(changed: HTMLInputElement): Promise<void> {
    const ids = [...this.#badges.querySelectorAll<HTMLInputElement>('input:checked')].map((b) => b.value);
    if (ids.length > SHOWCASE_MAX) {
      changed.checked = false;
      setText(this.#error, t('stats.showcaseTooMany'));
      return;
    }
    try {
      await this.#api.showcase(ids);
      setText(this.#error, t('stats.showcaseSaved'));
    } catch (error) {
      logger.warning('stats.showcaseFailed', errorContext(error));
      changed.checked = !changed.checked;
      setText(this.#error, t('stats.showcaseFailed'));
    }
  }
}
