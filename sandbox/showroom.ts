/**
 * The showroom page of the sandbox: every boss, phase and attack and every
 * enemy, drawn by the renderer of the game in all three styles.
 */
import '../css/main.css';
import { drawnWeapons, loadShipLook } from '../js/modules/accounts/ship-look.ts';
import { ApiTransport } from '../js/modules/accounts/api-transport.ts';
import { useSavedSetup } from '../js/modules/config/saved-setup.ts';
import type { BossAttackId, BossDef, EnemyDef } from '../js/modules/config/schemas.ts';
import { detach } from '../js/modules/core/detach.ts';
import { browserStorage } from '../js/modules/persistence/storage-port.ts';
import { Effects } from '../js/modules/render/effects.ts';
import { Renderer } from '../js/modules/render/renderer.ts';
import { SpriteCache } from '../js/modules/render/sprite-cache.ts';
import { byId } from '../js/modules/ui/dom.ts';
import { enemyName } from '../js/modules/ui/enemy-name.ts';
import { t } from '../js/modules/ui/i18n.ts';
import { syncHudIcons } from '../js/modules/ui/modern-hud-icons.ts';
import { Parallax } from '../js/modules/ui/parallax.ts';
import type { ChosenAttack } from '../js/modules/world/types.ts';
import { VISUAL_STYLE_IDS } from '../shared/visual-styles.ts';
import { gameMarkup } from './game-markup.ts';
import { SandboxPage } from './sandbox-page.ts';
import { attacksOf, choicesOf, SHIP_PATHS, SHOWN_BOSSES, SHOWN_ENEMIES, ShowroomWorld, type Act, type Phase } from './showroom-world.ts';

declare global {
  interface Window {
    /** For the browser gate: the show, and running it faster than the clock. */
    showroom?: { readonly show: () => ShowroomWorld; readonly run: (seconds: number) => void };
  }
}

const STEP = 1 / 60;
/** A page that was hidden does not catch up. */
const LONGEST_FRAME = 0.1;

const storage = browserStorage();
const server = import.meta.env.VITE_LEADERBOARD_URL ?? '';
if (server !== '') await useSavedSetup(new ApiTransport(server), storage);

const game = gameMarkup();
byId('showroom-stage', HTMLElement).append(game);

const field = (id: string): HTMLSelectElement => byId(id, HTMLSelectElement);
const canvas = byId('arena', HTMLCanvasElement);
const sprites = new SpriteCache();
const effects = new Effects();
const look = loadShipLook(browserStorage());
const renderer = new Renderer(canvas, sprites, effects, () => look);
const parallax = new Parallax(byId('starfield', HTMLElement));

/** `bigMeteor` as `Big meteor`. */
const words = (id: string): string => {
  const spaced = id.replaceAll(/([A-Z])/gu, ' $1').toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
};

const option = (value: string, text: string): HTMLOptionElement => new Option(text, value);

function group(label: string, options: readonly HTMLOptionElement[]): HTMLOptGroupElement {
  const made = document.createElement('optgroup');
  made.label = label;
  made.append(...options);
  return made;
}

field('show-who').append(
  group('Bosses', SHOWN_BOSSES.map(({ id }) => option(id, t(`boss.${id}`)))),
  group('Enemies', SHOWN_ENEMIES.map(({ id }) => option(id, enemyName(id)))),
);

const shownBoss = (): BossDef | undefined => SHOWN_BOSSES.find(({ id }) => id === field('show-who').value);
const shownEnemy = (): EnemyDef => {
  const found = SHOWN_ENEMIES.find(({ id }) => id === field('show-who').value) ?? SHOWN_ENEMIES[0];
  if (found === undefined) throw new Error('The game has no enemies');
  return found;
};
const shownPhase = (): Phase => (field('show-phase').value === '3' ? 3 : field('show-phase').value === '2' ? 2 : 1);

/** The controls that fit who is on show; a choice that still exists stays. */
function syncControls(): void {
  const boss = shownBoss();
  for (const [id, forBoss] of [['show-phase', true], ['show-enraged', true], ['show-count', false]] as const) {
    const hidden = forBoss !== (boss !== undefined);
    const row = byId(id, HTMLElement).closest<HTMLElement>('.row');
    if (row !== null) row.hidden = hidden;
  }
  const attack = field('show-attack');
  const before = attack.value;
  const only = boss === undefined
    ? [...choicesOf(shownEnemy().id).map((id) => option(id, words(id))), option('none', 'None, it only moves')]
    : attacksOf(boss.id, shownPhase()).map((id) => option(id, words(id)));
  attack.replaceChildren(option('', 'All, as in the game'), ...only);
  attack.value = [...attack.options].some(({ value }) => value === before) ? before : '';
}

function shownAct(): Act {
  const boss = shownBoss();
  const attack = field('show-attack').value;
  if (boss !== undefined) {
    return { kind: 'boss', id: boss.id, phase: shownPhase(), attack: attack === '' ? null : attack as BossAttackId, enraged: byId('show-enraged', HTMLInputElement).checked };
  }
  const count = Math.min(6, Math.max(1, Math.round(Number(byId('show-count', HTMLInputElement).value)) || 1));
  return { kind: 'enemy', id: shownEnemy().id, count, attack: attack === '' ? null : attack as ChosenAttack | 'none' };
}

/** Values as text: `{ speed: 70, band: [0.1, 0.3] }` becomes `speed 70, band 0.1 to 0.3`. */
function asText(value: unknown): string {
  if (Array.isArray(value)) return value.map(asText).join(value.every((item) => typeof item === 'number') ? ' to ' : '; ');
  if (typeof value === 'object' && value !== null) return Object.entries(value).map(([key, inner]) => (key === 'kind' ? asText(inner) : `${words(key).toLowerCase()} ${asText(inner)}`)).join(', ');
  return typeof value === 'string' ? words(value).toLowerCase() : String(value);
}

function showNumbers(): void {
  const boss = shownBoss();
  let rows: [string, unknown][];
  if (boss === undefined) {
    const { hp, speed, size, points, movement, aim, attack, levels } = shownEnemy();
    rows = [['Hull', hp], ['Speed', speed], ['Size', size], ['Points', points], ['Levels', levels], ['Movement', movement], ['Aim', aim], ['Attack', attack]];
  } else {
    const phase = boss.phases[shownPhase() - 1];
    rows = [
      ['Level', boss.level], ['Hull', boss.hp], ['Size', boss.size], ['Points', boss.score], ['Movement', boss.movement],
      ['Pause between attacks', `${String(boss.baseCooldown * (phase?.cooldownScale ?? 1))} s`],
      ...(phase?.attacks ?? []).map(({ attack, params }): [string, unknown] => [words(attack), params]),
    ];
  }
  byId('show-numbers', HTMLElement).replaceChildren(...rows.map(([name, value]) => {
    const term = document.createElement('dt');
    term.textContent = name;
    const text = document.createElement('dd');
    text.textContent = asText(value);
    const row = document.createElement('div');
    row.append(term, text);
    return row;
  }));
}

function shownPath(): (typeof SHIP_PATHS)[number] {
  return SHIP_PATHS.find((path) => path === field('show-path').value) ?? 'circle';
}

let show: ShowroomWorld;
let disconnect = (): void => undefined;
let pointer: { readonly x: number; readonly y: number } | null = null;

function restart(): void {
  disconnect();
  show = new ShowroomWorld(shownAct());
  show.path = shownPath();
  if (pointer !== null) show.pointer = pointer;
  const { world } = show;
  effects.clear();
  disconnect = effects.connect(world.events, () => world.player.pos, () => drawnWeapons(look, sprites.style));
}

async function showStyle(): Promise<void> {
  const style = VISUAL_STYLE_IDS.find((id) => id === field('show-style').value) ?? 'retro';
  await Promise.all([sprites.load(style), renderer.prepare(style)]);
  // Another style was chosen meanwhile, and its own load shows it.
  if (field('show-style').value !== style) return;
  document.body.dataset['style'] = style;
  page.show(style);
  syncHudIcons(game, style);
  renderer.requestWeapons();
}

field('show-style').addEventListener('change', () => { detach(showStyle(), 'showroom.styleFailed'); });
for (const id of ['show-who', 'show-phase', 'show-attack', 'show-enraged', 'show-count']) {
  byId(id, HTMLElement).addEventListener('change', () => {
    syncControls();
    showNumbers();
    restart();
  });
}
field('show-path').addEventListener('change', () => { show.path = shownPath(); });
byId('show-restart', HTMLButtonElement).addEventListener('click', restart);
byId('showroom-form', HTMLFormElement).addEventListener('submit', (event) => {
  event.preventDefault();
  show.attackNow();
});
canvas.addEventListener('pointermove', (event) => {
  const box = canvas.getBoundingClientRect();
  const { width, height } = show.world.config.rules.arena;
  pointer = { x: ((event.clientX - box.x) / box.width) * width, y: ((event.clientY - box.y) / box.height) * height };
  show.pointer = pointer;
});

const page = new SandboxPage('bosses', byId('showroom-form', HTMLElement), true);
field('show-style').value = page.look;
syncControls();
showNumbers();
restart();
detach(showStyle(), 'showroom.styleFailed');

let last = performance.now();
let waiting = 0;
function frame(now: number): void {
  const dt = Math.min(LONGEST_FRAME, Math.max(0, now - last) / 1000) * Number(field('show-speed').value);
  last = now;
  waiting += dt;
  while (waiting >= STEP) {
    show.step(STEP);
    waiting -= STEP;
  }
  parallax.update(show.world);
  renderer.render(show.world, waiting / STEP, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.showroom = {
  show: () => show,
  run(seconds) {
    for (let left = seconds; left > 0; left -= STEP) show.step(STEP);
  },
};
