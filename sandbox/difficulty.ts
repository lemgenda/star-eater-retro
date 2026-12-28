/** The difficulty panel of Survival: sliders, what they mean for players, a test, and publishing for everyone. */
import { ApiTransport } from '../js/modules/accounts/api-transport.ts';
import { loadConfig } from '../js/modules/config/game-config.ts';
import { DIFFICULTY_TEST_HASH, DifficultyApi, numbersOf, withNumbers } from '../js/modules/config/published-difficulty.ts';
import { detach } from '../js/modules/core/detach.ts';
import { errorContext, logger } from '../js/modules/core/logger.ts';
import { browserStorage } from '../js/modules/persistence/storage-port.ts';
import { STORAGE_KEYS } from '../js/modules/persistence/storage-keys.ts';
import { byId } from '../js/modules/ui/dom.ts';
import { difficultySettingsSchema, type DifficultyNumbers } from '../shared/difficulty-settings.ts';
import { DifficultyChart, LINES } from './difficulty-chart.ts';
import { changedKeys, DifficultyFields, withNumber } from './difficulty-fields.ts';
import { enemiesByThreat, nextLevels, PLAYERS, threatByLevel } from './difficulty-forecast.ts';
import { DifficultyPublisher } from './difficulty-publisher.ts';
import { element, tableRow } from './elements.ts';

/** The forecast waits this long after the last move of a slider. */
const PAUSE_MS = 60;
const SHOWN_LEVELS = 5;

const config = loadConfig();
const factory = numbersOf(config.difficulty);
const storage = browserStorage();
let published: DifficultyNumbers = factory;
let numbers: DifficultyNumbers = factory;
let draw = 1;
let waiting: number | undefined;

const status = byId('difficulty-status', HTMLElement);
const publish = byId('difficulty-publish', HTMLButtonElement);
const discard = byId('difficulty-discard', HTMLButtonElement);
const test = byId('difficulty-test', HTMLButtonElement);
const player = byId('difficulty-player', HTMLSelectElement);
const start = byId('difficulty-start', HTMLInputElement);
const from = byId('difficulty-from', HTMLInputElement);
const text = byId('difficulty-text', HTMLTextAreaElement);
const ask = byId('difficulty-ask', HTMLDialogElement);
const chart = new DifficultyChart(byId('difficulty-chart', HTMLElement), byId('difficulty-read', HTMLElement));

const say = (message: string): void => {
  status.textContent = message;
};
const checked = (): ReturnType<typeof difficultySettingsSchema.safeParse> => difficultySettingsSchema.safeParse({ version: 1, numbers });

/** The number in `field`, kept within its limits. */
function levelIn(field: HTMLInputElement): number {
  const level = Math.min(Number(field.max), Math.max(Number(field.min), Math.round(Number(field.value))));
  field.value = String(level);
  return level;
}

function showLevels(): void {
  const kind = PLAYERS.find((p) => p === player.value) ?? 'average';
  const first = levelIn(from);
  byId('difficulty-levels', HTMLTableSectionElement).replaceChildren(
    ...nextLevels(config, withNumbers(config.difficulty, numbers), kind, first, SHOWN_LEVELS, draw).map((l) =>
      tableRow(String(l.level), l.mission, l.enemies, l.threat, l.reinforcements ? 'Possible' : 'No')),
  );
}

function showForecast(): void {
  const rules = withNumbers(config.difficulty, numbers);
  const points = threatByLevel(config, rules);
  chart.show(points);
  byId('difficulty-chart-rows', HTMLTableSectionElement).replaceChildren(
    ...points.map((p) => tableRow(String(p.level), ...LINES.map(({ id }) => String(Math.round(p[id]))))),
  );
  const enemies = enemiesByThreat(config, rules);
  const most = Math.max(...enemies.map((e) => e.threat));
  byId('difficulty-enemies', HTMLTableSectionElement).replaceChildren(
    ...enemies.map((e) => {
      const bar = element('progress');
      bar.max = most;
      bar.value = e.threat;
      bar.setAttribute('aria-hidden', 'true');
      const cell = element('span');
      cell.append(bar, ` ${e.threat.toFixed(1)}`);
      return tableRow(e.name, cell, String(e.pointsToday), String(e.points));
    }),
  );
  showLevels();
}

function show(): void {
  fields.show(numbers, published);
  const changes = changedKeys(numbers, published).length;
  const fits = checked().success;
  if (!fits) say('These numbers do not fit together.');
  else if (changes === 0) say('No changes. These are the published numbers.');
  else say(`${String(changes)} ${changes === 1 ? 'change' : 'changes'} not published yet.`);
  status.classList.toggle('is-pending', !fits || changes > 0);
  publish.disabled = !fits || changes === 0 || publisher === null;
  discard.disabled = changes === 0;
  test.disabled = !fits;
  window.clearTimeout(waiting);
  if (fits) waiting = window.setTimeout(showForecast, PAUSE_MS);
}

function confirmed(question: string, detail: string): Promise<boolean> {
  byId('difficulty-ask-title', HTMLElement).textContent = question;
  byId('difficulty-ask-text', HTMLElement).textContent = detail;
  ask.returnValue = '';
  ask.showModal();
  return new Promise((resolve) => {
    ask.addEventListener('close', () => {
      resolve(ask.returnValue === 'yes');
    }, { once: true });
  });
}

const fields = new DifficultyFields(byId('difficulty-fields', HTMLElement), (key, value) => {
  numbers = withNumber(numbers, key, value ?? published[key]);
  show();
});

const url = import.meta.env.VITE_LEADERBOARD_URL ?? '';
const publisher =
  url === ''
    ? null
    : new DifficultyPublisher({
        api: new DifficultyApi(new ApiTransport(url)),
        list: byId('difficulty-versions', HTMLElement),
        confirm: confirmed,
        say,
        published(settings) {
          published = settings?.numbers ?? factory;
          numbers = published;
          show();
        },
      });

function onPress(id: string, act: () => void): void {
  byId(id, HTMLButtonElement).addEventListener('click', act);
}

onPress('difficulty-publish', () => {
  const settings = checked();
  if (settings.success && publisher !== null) detach(publisher.publish(settings.data), 'sandbox.difficultyRejected');
});
onPress('difficulty-factory', () => {
  if (publisher === null) say('This copy of the site has no server to publish to.');
  else detach(publisher.factory(), 'sandbox.difficultyRejected');
});
onPress('difficulty-discard', () => {
  numbers = published;
  show();
});
onPress('difficulty-test', () => {
  storage.write(STORAGE_KEYS.difficultyTest, checked().data);
  window.open(`../index.html${DIFFICULTY_TEST_HASH}=${String(levelIn(start))}`, '_blank', 'noopener');
});
onPress('difficulty-again', () => {
  draw += 1;
  showLevels();
});
onPress('difficulty-copy', () => {
  text.value = JSON.stringify({ version: 1, numbers });
  text.select();
  detach(navigator.clipboard.writeText(text.value).then(() => {
    say('Copied.');
  }), 'sandbox.copyRejected');
});
onPress('difficulty-import', () => {
  const read = difficultySettingsSchema.safeParse(parsed(text.value));
  if (!read.success) {
    say('This text holds no difficulty numbers the game can use.');
    return;
  }
  numbers = read.data.numbers;
  show();
});
player.addEventListener('change', showLevels);
from.addEventListener('change', showLevels);

/** The JSON in a text; null when it is none. */
function parsed(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    logger.info('sandbox.importNotJson', errorContext(error));
    return null;
  }
}

byId('difficulty-off', HTMLElement).hidden = config.difficulty.active;
show();
if (publisher !== null) detach(publisher.load(), 'sandbox.difficultyRejected');
