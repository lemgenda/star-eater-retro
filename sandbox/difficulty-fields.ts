/** The sliders of the difficulty panel: their names, their groups, and what they show. */
import { DIFFICULTY_LIMITS, DIFFICULTY_PAIRS, type DifficultyKey, type DifficultyNumbers } from '../shared/difficulty-settings.ts';
import { element } from './elements.ts';

interface Field {
  readonly key: DifficultyKey;
  readonly label: string;
  readonly help?: string;
  readonly percent?: boolean;
}

interface FieldGroup {
  readonly title: string;
  readonly text: string;
  readonly fields: readonly Field[];
}

export const FIELD_GROUPS: readonly FieldGroup[] = [
  {
    title: 'Strength of a level',
    text: 'How much threat a level may hold. This changes the difficulty most.',
    fields: [
      { key: 'budget.start', label: 'At the start', help: 'Everybody gets this much from level 76.' },
      { key: 'budget.levels', label: 'Growth with the levels', help: 'The most that higher levels add.' },
      { key: 'budget.levelsForHalf', label: 'Levels until half of the growth', help: 'Smaller: it gets hard sooner.' },
      { key: 'budget.perScore', label: 'For good players', help: 'What a perfect player gets on top.' },
      { key: 'budget.limits.0', label: 'Never less than' },
      { key: 'budget.limits.1', label: 'Never more than' },
    ],
  },
  {
    title: 'Score of the player',
    text: 'What counts when the game judges a player. The chart shows three fixed kinds of player, so these sliders do not move it: try them with "Test here".',
    fields: [
      { key: 'pilot.weights.ship', label: 'Upgrades of the ship' },
      { key: 'pilot.weights.levels', label: 'Levels cleared' },
      { key: 'pilot.weights.kills', label: 'Kills against damage taken' },
      { key: 'pilot.weights.accuracy', label: 'Accuracy' },
      { key: 'pilot.weights.hull', label: 'Hull kept' },
      { key: 'pilot.weights.pickups', label: 'Useful items picked up', help: 'Items the ship cannot use, and bombs, do not count.' },
      { key: 'pilot.smoothing', label: 'How fast it follows the last level', help: 'Higher: one good or bad level counts for more.', percent: true },
    ],
  },
  {
    title: 'Bosses and escorts',
    text: 'The first five bosses always come alone and in order.',
    fields: [
      { key: 'bosses.choices', label: 'Groups to draw from', help: 'Higher: more surprise, less exact.' },
      { key: 'bosses.escorts.fromLevel', label: 'Escorts from level', help: 'They start after the first five bosses, from level 165.' },
      { key: 'bosses.escorts.start', label: 'Escorts at first' },
      { key: 'bosses.escorts.every', label: 'Levels until one more' },
      { key: 'bosses.escorts.most', label: 'Most escorts' },
    ],
  },
  {
    title: 'Reinforcements',
    text: 'Only in "Kill \'em all" and "Keep \'em coming".',
    fields: [
      { key: 'reinforcements.threatDown.0', label: 'First when this much is beaten', percent: true },
      { key: 'reinforcements.threatDown.1', label: 'Second when this much is beaten', percent: true },
      { key: 'reinforcements.timeShare', label: 'In less than this share of the time', help: 'Higher: they come more often.', percent: true },
      { key: 'reinforcements.hullAbove', label: 'With more hull left than', percent: true },
      { key: 'reinforcements.extra.0', label: 'Smallest group', help: 'Share of a full field.', percent: true },
      { key: 'reinforcements.extra.1', label: 'Largest group', percent: true },
    ],
  },
  {
    title: 'Threat of the enemies',
    text: 'What makes an enemy dangerous. Changes the table of enemies and the points.',
    fields: [
      { key: 'threat.weights.hull', label: 'Hull' },
      { key: 'threat.weights.damage', label: 'Damage' },
      { key: 'threat.weights.pace', label: 'Speed and size' },
      { key: 'threat.weights.cunning', label: 'Clever movement and aim' },
      { key: 'threat.weights.powers', label: 'Special abilities' },
      { key: 'points.perThreat', label: 'Points for each point of threat', help: 'No enemy ever pays more than the dearest one of today.' },
    ],
  },
];

const shown = (value: number, percent = false): string => (percent ? `${String(Math.round(value * 100))} %` : String(Math.round(value * 100) / 100));

/** The numbers with one changed; the other of its pair makes room. */
export function withNumber(numbers: DifficultyNumbers, key: DifficultyKey, value: number): DifficultyNumbers {
  const next = { ...numbers, [key]: value };
  for (const [low, high] of DIFFICULTY_PAIRS) {
    if (next[low] <= next[high]) continue;
    if (key === low) next[high] = value;
    else next[low] = value;
  }
  return next;
}

export const changedKeys = (a: DifficultyNumbers, b: DifficultyNumbers): DifficultyKey[] =>
  FIELD_GROUPS.flatMap((g) => g.fields.map((f) => f.key)).filter((key) => a[key] !== b[key]);

export class DifficultyFields {
  readonly #draw: ((numbers: DifficultyNumbers, published: DifficultyNumbers) => void)[] = [];

  /** `change` gets the number the user sets; undefined goes back to what is published. */
  constructor(host: HTMLElement, change: (key: DifficultyKey, value: number | undefined) => void) {
    FIELD_GROUPS.forEach((group, i) => {
      const count = element('span', 'difficulty-count');
      const box = element('details', 'difficulty-card');
      box.open = i === 0;
      const title = element('summary');
      title.append(element('span', '', group.title), count);
      box.append(title, element('p', 'difficulty-hint', group.text), ...group.fields.map((field) => this.#row(field, change)));
      this.#draw.push((numbers, published) => {
        const n = group.fields.filter(({ key }) => numbers[key] !== published[key]).length;
        count.textContent = n === 0 ? '' : `${String(n)} changed`;
      });
      host.append(box);
    });
  }

  show(numbers: DifficultyNumbers, published: DifficultyNumbers): void {
    for (const draw of this.#draw) draw(numbers, published);
  }

  #row({ key, label, help, percent }: Field, change: (key: DifficultyKey, value: number | undefined) => void): HTMLElement {
    const id = `field-${key.replaceAll('.', '-')}`;
    const { min, max, step } = DIFFICULTY_LIMITS[key];
    const name = element('label', '', label);
    name.htmlFor = id;
    const value = element('output');
    value.htmlFor.add(id);
    const range = element('input');
    range.type = 'range';
    range.id = id;
    Object.assign(range, { min: String(min), max: String(max), step: String(step) });
    range.addEventListener('input', () => {
      change(key, Number(range.value));
    });
    const undo = element('button', 'difficulty-undo', 'Undo');
    undo.type = 'button';
    undo.setAttribute('aria-label', `Undo: ${label}`);
    undo.addEventListener('click', () => {
      change(key, undefined);
      range.focus();
    });
    const row = element('div', 'difficulty-field');
    row.append(name, value, undo, range);
    if (help !== undefined) row.append(element('small', '', help));
    this.#draw.push((numbers, published) => {
      const changed = numbers[key] !== published[key];
      range.value = String(numbers[key]);
      range.setAttribute('aria-valuetext', shown(numbers[key], percent));
      value.textContent = shown(numbers[key], percent);
      undo.classList.toggle('is-idle', !changed);
      row.classList.toggle('is-changed', changed);
    });
    return row;
  }
}
