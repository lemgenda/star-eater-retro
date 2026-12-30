/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DifficultyApi, numbersOf } from '../../js/modules/config/published-difficulty.ts';
import { DIFFICULTY_KEYS, type DifficultySettings } from '../../shared/difficulty-settings.ts';
import { DifficultyChart } from '../../sandbox/difficulty-chart.ts';
import { changedKeys, DifficultyFields, FIELD_GROUPS, withNumber } from '../../sandbox/difficulty-fields.ts';
import { enemiesByThreat, nextLevels, threatByLevel } from '../../sandbox/difficulty-forecast.ts';
import { DifficultyPublisher, type PublisherOptions } from '../../sandbox/difficulty-publisher.ts';
import { difficultySettings } from '../helpers/difficulty-settings.ts';
import { FakeBackend } from '../helpers/fake-backend.ts';
import { config } from '../helpers/world.ts';

const ROUTE = '/admin/difficulty';
const own = config().difficulty;
const numbers = numbersOf(own);
const version = (id: number, over: object = {}): object => ({ id, by: 'Root', createdAt: Date.UTC(2026, 11, 28), restoredFrom: null, original: false, ...over });

beforeEach(() => {
  document.body.replaceChildren();
});

describe('the sliders of the difficulty panel', () => {
  it('offer every number that can be published, once', () => {
    const keys = FIELD_GROUPS.flatMap((g) => g.fields.map((f) => f.key));
    expect([...keys].sort()).toEqual([...DIFFICULTY_KEYS].sort());
  });

  it('report a move, mark it and take it back', () => {
    const change = vi.fn();
    const fields = new DifficultyFields(document.body, change);
    fields.show({ ...numbers, 'budget.start': 9 }, numbers);
    const range = document.querySelector<HTMLInputElement>('#field-budget-start');
    if (range === null) throw new Error('No slider');
    expect(range.closest('.is-changed')?.querySelector('output')?.textContent).toBe('9');
    expect(document.querySelector('.difficulty-count')?.textContent).toBe('1 changed');
    range.value = '11';
    range.dispatchEvent(new Event('input'));
    document.querySelector<HTMLButtonElement>('[aria-label="Undo: At the start"]')?.click();
    expect(change.mock.calls).toEqual([['budget.start', 11], ['budget.start', undefined]]);
  });

  it('keep the two ends of a pair in order', () => {
    const wide = withNumber(numbers, 'reinforcements.extra.0', 0.5);
    expect([wide['reinforcements.extra.0'], wide['reinforcements.extra.1']]).toEqual([0.5, 0.5]);
    expect(changedKeys(wide, numbers)).toEqual(['reinforcements.extra.0', 'reinforcements.extra.1']);
    expect(withNumber(numbers, 'reinforcements.threatDown.1', 0.6)['reinforcements.threatDown.0']).toBe(0.6);
  });
});

describe('the forecast of the difficulty panel', () => {
  it('gives better players more, and draws a line for each', () => {
    const points = threatByLevel(config(), own);
    for (const p of points) expect(p.strong).toBeGreaterThan(p.weak);
    const read = document.createElement('p');
    read.textContent = 'Idle';
    new DifficultyChart(document.body, read).show(points);
    expect(document.querySelectorAll('polyline')).toHaveLength(4);
    const svg = document.querySelector('svg');
    svg?.dispatchEvent(new Event('pointerleave'));
    expect(read.textContent).toBe('Idle');
  });

  it('shows the next levels with their bosses, the same for the same draw', () => {
    const five = nextLevels(config(), own, 'average', 88, 5, 1);
    expect(five.map((l) => l.level)).toEqual([88, 89, 90, 91, 92]);
    expect(five[2]).toMatchObject({ mission: "Who's the boss", enemies: 'Meteor Commander', reinforcements: false });
    expect(nextLevels(config(), own, 'average', 88, 5, 1)).toEqual(five);
    expect(nextLevels(config(), own, 'strong', 180, 1, 1)[0]?.enemies).toContain(' with ');
  });

  it('lists all enemies, the most dangerous first', () => {
    const list = enemiesByThreat(config(), own);
    expect(list).toHaveLength(16);
    expect(list[0]).toMatchObject({ name: 'Pink shooter', pointsToday: 35, points: 60 });
    expect(list[1]).toMatchObject({ name: 'Pink destroyer', pointsToday: 75, points: 60 });
  });
});

describe('publishing from the difficulty panel', () => {
  let said: string[] = [];
  let players: (DifficultySettings | null)[] = [];
  const list = (): HTMLElement => document.body;

  function publisher(backend: FakeBackend, over: Partial<PublisherOptions> = {}): DifficultyPublisher {
    said = [];
    players = [];
    return new DifficultyPublisher({
      api: new DifficultyApi(backend.api().transport),
      list: list(),
      confirm: () => Promise.resolve(true),
      say: (text) => { said.push(text); },
      published: (settings) => { players.push(settings); },
      ...over,
    });
  }

  it('publishes after a question, and brings a version back', async () => {
    const settings = difficultySettings({ 'budget.start': 7 });
    const backend = new FakeBackend()
      .on('GET', '/difficulty', { settings })
      .on('POST', ROUTE, { versions: [version(3), version(2, { original: true }), version(1, { by: null })] })
      .on('POST', `${ROUTE}/1/restore`, { versions: [version(4, { restoredFrom: 1 })] });
    await publisher(backend).publish(settings);
    expect(backend.sent('POST', ROUTE)[0]?.body).toEqual({ settings });
    expect(said.at(-1)).toBe('Published for all players.');
    expect(players).toEqual([settings]);
    const items = [...document.querySelectorAll('li')].map((li) => li.textContent);
    expect(items[0]).toContain('In use.');
    expect(items[1]).toContain('factory numbers');
    expect(items[2]).toContain('a former admin');
    document.querySelector<HTMLButtonElement>('[aria-label="Bring back version 1"]')?.click();
    await vi.waitFor(() => {
      expect(document.querySelector('li')?.textContent).toContain('version 1 again');
    });
  });

  it('changes nothing without a yes', async () => {
    const backend = new FakeBackend();
    const asked = publisher(backend, { confirm: () => Promise.resolve(false) });
    await asked.publish(difficultySettings());
    await asked.factory();
    expect(backend.sent('POST', ROUTE)).toHaveLength(0);
  });

  it('shows what players have even to somebody who may not publish, and says why', async () => {
    const backend = new FakeBackend().on('GET', '/difficulty', { settings: null }).fail('GET', ROUTE, 'forbidden', 403);
    await publisher(backend).load();
    expect(players).toEqual([null]);
    expect(said).toEqual(['Only admins can publish.']);
  });
});
