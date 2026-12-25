/**
 * The game's own HUD or background for the sandbox. The page is shown twice in
 * a frame: `?part=hud` over the sandbox's canvas, `?part=background` under it.
 * Markup, styles and code are the game's; only the numbers come from the
 * sandbox, set on a real game world.
 */
import '../css/main.css';
import type { PilotRank } from '../shared/pilot-rank.ts';
import type { VisualStyleId } from '../shared/visual-styles.ts';
import { createBoss } from '../js/modules/bosses/boss-system.ts';
import { loadConfig } from '../js/modules/config/game-config.ts';
import { detach } from '../js/modules/core/detach.ts';
import { RetroHudLayer } from '../js/modules/render/retro-hud-layer.ts';
import { SpriteCache } from '../js/modules/render/sprite-cache.ts';
import { startRun } from '../js/modules/simulation/simulation.ts';
import { applyStaticText, byId } from '../js/modules/ui/dom.ts';
import { Hud } from '../js/modules/ui/hud.ts';
import { MissionPanel } from '../js/modules/ui/mission-panel.ts';
import { syncHudIcons } from '../js/modules/ui/modern-hud-icons.ts';
import { Parallax } from '../js/modules/ui/parallax.ts';
import { showPilotTag } from '../js/modules/ui/pilot-tag.ts';
import { ionPulseStats } from '../js/modules/powerups/power-stats.ts';
import { beamStats } from '../js/modules/weapons/weapon-stats.ts';
import type { GameMode, Mission, World } from '../js/modules/world/types.ts';
import page from '../index.html?raw';

/** What the sandbox tells the stage each frame. Shares run from 0 to 1. */
export interface StageState {
  readonly style: VisualStyleId;
  readonly mode: GameMode;
  readonly time: number;
  readonly rank: PilotRank;
  readonly score: number;
  readonly lives: number;
  readonly stars: number;
  /** Survival only. */
  readonly mission: Mission['id'];
  readonly shield: { readonly on: boolean; readonly hp: number; readonly max: number };
  readonly hull: { readonly hp: number; readonly max: number };
  /** The share of the Ion Pulse's wait still left. */
  readonly ionWait: number;
  /** The share of the beam's sweep used; null while it is off. */
  readonly beamUsed: number | null;
  readonly starTimers: boolean;
  readonly boss: boolean;
  /** Where the ship is, as shares of the arena. */
  readonly ship: { readonly x: number; readonly y: number };
}

declare global {
  interface Window {
    gameStage?: { readonly show: (state: StageState) => void };
  }
}

const CAMPAIGN_LEVEL = 74;
const SURVIVAL_LEVEL = 76;

const config = loadConfig();

function newWorld(mode: GameMode, boss: boolean): World {
  const world = startRun(config, { seed: 1, mode, assist: false, startLevel: mode === 'endless' ? SURVIVAL_LEVEL : CAMPAIGN_LEVEL });
  const [first] = config.bossOrder;
  if (boss && first !== undefined) createBoss(world, first, false, 0, 1);
  return world;
}

function missionOf(id: Mission['id']): Mission {
  const [first] = config.enemiesByIndex;
  if (first === undefined) throw new Error('The game has no enemies');
  switch (id) {
    case 'hunt':
      return { id, goal: 6, target: first.id };
    case 'waves':
      return { id, goal: 3, size: 6 };
    case 'survive':
      return { id, goal: 60 };
    case 'killAll':
    case 'bosses':
      return { id: 'killAll', goal: 16 };
  }
}

function apply(world: World, state: StageState): void {
  const { run, player, powers } = world;
  world.time = state.time;
  run.score = state.score;
  run.progress = state.stars;
  player.lives = state.lives;
  if (player.health !== null) Object.assign(player.health, { shield: state.shield.hp, shieldMax: state.shield.max, hull: state.hull.hp, hullMax: state.hull.max });
  if (state.mode === 'endless') run.plan = { ...run.plan, mission: missionOf(state.mission) };
  powers.shield.status = state.shield.on ? 'active' : 'ready';
  powers.shield.remaining = config.rules.powerups.shield.base.duration;
  powers.ionPulse.status = state.ionWait > 0 ? 'cooldown' : 'ready';
  powers.ionPulse.remaining = state.ionWait * ionPulseStats(world).cooldown;
  run.arsenal.beam.status = state.beamUsed === null ? 'ready' : 'firing';
  run.arsenal.beam.timer = (state.beamUsed ?? 0) * beamStats(world).duration;
  world.freeze = state.starTimers ? config.rules.powerups.freeze.duration / 2 : 0;
  player.starPower = state.starTimers ? config.rules.powerups.starPower.duration / 2 : 0;
  player.pos = { x: state.ship.x * config.rules.arena.width, y: state.ship.y * config.rules.arena.height };
}

const source = new DOMParser().parseFromString(page, 'text/html');
const game = byId('game', HTMLElement, source);
// The icons' own addresses are relative to the game's page: give them the bundled ones before they load.
syncHudIcons(game, 'retro');
document.body.append(document.adoptNode(game));
const part = new URLSearchParams(location.search).get('part') ?? 'hud';
document.body.dataset['part'] = part;
applyStaticText();

const sprites = new SpriteCache();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let shownStyle: VisualStyleId | null = null;
let world: World | null = null;
let shownKey = '';

function showStyle(style: VisualStyleId): void {
  if (shownStyle === style) return;
  shownStyle = style;
  document.body.dataset['style'] = style;
  syncHudIcons(document.body, style);
  detach(sprites.load(style), 'sandbox.stageSpritesFailed');
}

function hudPainter(): (state: StageState, world: World) => void {
  const hud = new Hud();
  const mission = new MissionPanel(sprites);
  const retro = new RetroHudLayer(byId('game', HTMLElement));
  return (state, next) => {
    showPilotTag('Sandbox', state.rank);
    hud.update(next);
    mission.update(next);
    retro.render(state.style === 'retro' ? { time: state.time, reducedMotion: reducedMotion.matches } : null);
  };
}

function backgroundPainter(): (state: StageState, world: World) => void {
  const starfield = byId('starfield', HTMLElement);
  document.body.replaceChildren(starfield);
  const parallax = new Parallax(starfield);
  return (_state, next) => { parallax.update(next); };
}

const paint = part === 'background' ? backgroundPainter() : hudPainter();

window.gameStage = {
  show(state) {
    showStyle(state.style);
    const key = `${state.mode}/${String(state.boss)}`;
    if (world === null || key !== shownKey) world = newWorld(state.mode, state.boss);
    shownKey = key;
    apply(world, state);
    paint(state, world);
  },
};
