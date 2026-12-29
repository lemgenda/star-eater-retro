/**
 * @vitest-environment jsdom
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, type MyStats } from '../../shared/stats-contract.ts';
import type { StatsApi } from '../../js/modules/accounts/stats-api.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import { setLocale } from '../../js/modules/ui/i18n.ts';
import { duration, StatsPanel } from '../../js/modules/ui/stats-panel.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';

const MINE: MyStats = {
  stats: { 'kills.total': 1234567, 'time.active': 3720, 'shots.starBlaster': 10, 'hits.starBlaster': 9, 'bosses.skullReaper': 2 },
  streak: { current: 3, best: 5 },
  longestSessionS: 1800,
  achievements: [{ id: 'firstBlood', earnedAt: 1, showcased: true }],
};

beforeEach(() => {
  loadIndexHtml();
  setLocale('en');
});

describe('stats panel', () => {
  it('shows the numbers, masks hidden badges and limits the showcase', async () => {
    const shown: string[][] = [];
    const api = { mine: () => Promise.resolve(MINE), showcase: (ids: string[]) => Promise.resolve(void shown.push(ids)) } as unknown as StatsApi;
    const panel = new StatsPanel(api);
    await panel.load();
    expect(duration(3720)).toBe('1 h 2 min');
    expect(byId('stats-streak', HTMLElement).textContent).toBe('Daily streak: 3 days (best 5)');
    expect(byId('stats-list', HTMLElement).textContent).toContain('90% of 10 shots');
    expect(byId('stats-list', HTMLElement).textContent).toContain('1,234,567');
    const badges = byId('stats-badges', HTMLUListElement);
    const badge = (id: string): HTMLButtonElement => {
      const button = badges.querySelector<HTMLButtonElement>(`button[value=${id}]`);
      if (button === null) throw new Error(`No badge ${id}`);
      return button;
    };
    const names = [...badges.querySelectorAll('button')].map((button) => button.getAttribute('aria-label'));
    expect(names).toContain('Hidden achievement');
    expect(names.join()).not.toContain('Untouchable');
    expect(byId('stats-picked', HTMLElement).textContent).toMatch(/^Earned 1 of \d+\./u);
    const first = badge('firstBlood');
    expect(first.getAttribute('aria-pressed')).toBe('true');
    expect(first.querySelector('img')?.loading).toBe('lazy');
    expect(first.querySelector('img')?.getAttribute('src')).toContain('/assets/images/badge-icons/asteroid.svg');
    expect(badge('bossMeteorCommander').querySelector('img')?.getAttribute('src')).toContain('/assets/images/badge-icons/exploding-planet.svg');
    // The words of the badge in hand stand below the grid; one not yet earned cannot be chosen.
    badge('veteran').click();
    expect(badge('veteran').getAttribute('aria-disabled')).toBe('true');
    expect(byId('stats-badge-text', HTMLElement).textContent).toBe(badge('veteran').getAttribute('aria-label'));
    expect(shown).toEqual([]);
    first.click();
    await Promise.resolve();
    expect(shown).toEqual([[]]);
    expect(first.getAttribute('aria-pressed')).toBe('false');
  });

  it('takes no fourth badge, and puts one back that the server refused', async () => {
    const ids = ACHIEVEMENTS.slice(0, 4).map((def) => def.id);
    const mine: MyStats = { ...MINE, achievements: ids.map((id, i) => ({ id, earnedAt: 1, showcased: i < 3 })) };
    const api = { mine: () => Promise.resolve(mine), showcase: () => Promise.reject(new TypeError('down')) } as unknown as StatsApi;
    await new StatsPanel(api).load();
    const buttons = ids.map((id) => document.querySelector<HTMLButtonElement>(`#stats-badges button[value=${id}]`));
    buttons[3]?.click();
    expect(buttons[3]?.getAttribute('aria-pressed')).toBe('false');
    expect(byId('stats-badges-error', HTMLElement).textContent).not.toBe('');
    buttons[0]?.click();
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('false');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(buttons[0]?.getAttribute('aria-pressed')).toBe('true');
  });

  it('names each badge for its Modern medal, which colours only achievements that exist', async () => {
    const api = { mine: () => Promise.resolve(MINE) } as unknown as StatsApi;
    await new StatsPanel(api).load();
    const ids = ACHIEVEMENTS.map((def) => def.id);
    const cards = [...byId('stats-badges', HTMLUListElement).querySelectorAll('button')];
    expect(cards.map((button) => button.value)).toEqual(ids);
    expect(cards.every((button) => button.querySelector('.badge-medal > img') !== null)).toBe(true);
    const css = readFileSync(join(process.cwd(), 'css', 'components', 'badges-modern.css'), 'utf8');
    const coloured = [...css.matchAll(/\[value="(\w+)"\]/gu)].map((match) => match[1]);
    expect(coloured.length).toBeGreaterThan(0);
    expect(coloured.filter((id) => !(ids as readonly (string | undefined)[]).includes(id))).toEqual([]);
  });
});
