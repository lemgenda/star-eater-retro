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
  stats: { 'kills.total': 42, 'time.active': 3720, 'shots.starBlaster': 10, 'hits.starBlaster': 9, 'bosses.skullReaper': 2 },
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
    const badges = byId('stats-badges', HTMLUListElement);
    expect(badges.textContent).toContain('Hidden achievement');
    expect(badges.textContent).not.toContain('Untouchable');
    const first = badges.querySelector<HTMLInputElement>('input[value=firstBlood]');
    expect(first?.checked).toBe(true);
    expect(first?.closest('li')?.classList.contains('badge-earned')).toBe(true);
    expect(first?.closest('li')?.querySelector('img')?.loading).toBe('lazy');
    expect(badges.querySelector<HTMLImageElement>('input[value=firstBlood]')?.parentElement?.querySelector('img')?.getAttribute('src')).toContain('/assets/images/badge-icons/asteroid.svg');
    expect(badges.querySelector<HTMLImageElement>('input[value=bossMeteorCommander]')?.parentElement?.querySelector('img')?.getAttribute('src')).toContain('/assets/images/badge-icons/exploding-planet.svg');
    expect(badges.querySelector<HTMLInputElement>('input[value=veteran]')?.disabled).toBe(true);
    expect(badges.querySelector<HTMLInputElement>('input[value=veteran]')?.closest('li')?.classList.contains('badge-locked')).toBe(true);
  });

  it('lists only the chosen badges until the player asks for all', async () => {
    const api = { mine: () => Promise.resolve(MINE) } as unknown as StatsApi;
    await new StatsPanel(api).load();
    const visible = (): number => byId('stats-badges', HTMLUListElement).querySelectorAll('li:not([hidden])').length;
    const toggle = byId('stats-badges-toggle', HTMLButtonElement);
    const total = byId('stats-badges', HTMLUListElement).children.length;
    expect(visible()).toBe(1);
    expect(toggle.textContent).toBe(`Show all achievements (1 of ${String(total)} earned)`);
    toggle.click();
    expect(visible()).toBe(total);
    expect(toggle.textContent).toBe('Show only the chosen badges');
    toggle.click();
    expect(visible()).toBe(1);
  });

  it('names each badge for its Modern medal, which colours only achievements that exist', async () => {
    const api = { mine: () => Promise.resolve(MINE) } as unknown as StatsApi;
    await new StatsPanel(api).load();
    const ids = ACHIEVEMENTS.map((def) => def.id);
    const cards = [...byId('stats-badges', HTMLUListElement).children].filter((li) => li instanceof HTMLElement);
    expect(cards.map((li) => li.dataset['badge'])).toEqual(ids);
    expect(cards.every((li) => li.querySelector('.badge-card-medal > img') !== null)).toBe(true);
    const css = readFileSync(join(process.cwd(), 'css', 'components', 'badges-modern.css'), 'utf8');
    const coloured = [...css.matchAll(/data-badge="(\w+)"/gu)].map((match) => match[1]);
    expect(coloured.length).toBeGreaterThan(0);
    expect(coloured.filter((id) => !(ids as readonly (string | undefined)[]).includes(id))).toEqual([]);
  });
});
