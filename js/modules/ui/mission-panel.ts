/**
 * The mission row of the Endless HUD (spec 13.2): the mission, a picture of
 * its target, and how far it is. Every style uses the same elements and frames
 * them its own way (css/components/hud-*.css, render/retro-hud-layer.ts).
 */
import { bossDef, enemyDef } from '../config/game-config.ts';
import { missionDone, surviveLeft } from '../endless/mission-flow.ts';
import type { SpriteCache } from '../render/sprite-cache.ts';
import type { Mission, World } from '../world/types.ts';
import { byId, setText } from './dom.ts';
import { enemyName } from './enemy-name.ts';
import { t } from './i18n.ts';

/** Seconds each remaining boss is shown. */
const BOSS_TURN = 2;
/** Picture size in canvas pixels; Retro scales few pixels up (render/retro-hud-layer.ts). */
const PICTURE = 128;
const RETRO_PICTURE = 28;

interface Target {
  readonly name: string;
  readonly sprite: string;
  readonly color: string;
}

/** `m:ss`, rounded up so that 0:00 means over. */
export function clock(seconds: number): string {
  const whole = Math.ceil(Math.max(0, seconds));
  return `${Math.floor(whole / 60)}:${(whole % 60).toString().padStart(2, '0')}`;
}

/** The enemy to hunt, or the remaining bosses in turn; null for the other missions. */
function missionTarget(world: World, mission: Mission): Target | null {
  if (mission.id === 'hunt') {
    const def = enemyDef(world.config, mission.target);
    return { name: enemyName(def.id), sprite: def.sprite, color: def.color };
  }
  if (mission.id !== 'bosses') return null;
  const left = world.bosses.filter((b) => !b.defeated);
  const shown = left[Math.floor(world.time / BOSS_TURN) % Math.max(1, left.length)];
  if (shown === undefined) return null;
  const def = bossDef(world.config, shown.def.id);
  return { name: t(`boss.${def.id}`), sprite: def.sprite, color: def.color };
}

/** The time left, or what is done out of the goal. */
function missionProgress(world: World, mission: Mission): string {
  if (mission.id === 'survive') return clock(surviveLeft(world));
  if (world.run.recharge > 0) return clock(world.run.recharge);
  return `${missionDone(world)} / ${mission.goal}`;
}

export class MissionPanel {
  readonly #sprites: Pick<SpriteCache, 'get' | 'style'>;
  readonly #heading = byId('mission-heading', HTMLElement);
  readonly #row = byId('mission', HTMLElement);
  readonly #name = byId('mission-name', HTMLElement);
  readonly #targetItem = byId('mission-target-item', HTMLElement);
  readonly #targetName = byId('mission-target-name', HTMLElement);
  readonly #picture = byId('mission-target', HTMLCanvasElement);
  readonly #progressLabel = byId('mission-progress-label', HTMLElement);
  readonly #progress = byId('mission-progress', HTMLOutputElement);
  /** The raster on the canvas; null while it is empty. */
  #drawn: HTMLCanvasElement | null = null;

  constructor(sprites: Pick<SpriteCache, 'get' | 'style'>) {
    this.#sprites = sprites;
  }

  update(world: World): void {
    // LemNet shows the fleet instead (ui/lemnet/lemnet-panel.ts).
    const mission = world.run.lemnet === null ? world.run.plan.mission : null;
    this.#heading.hidden = mission === null;
    this.#row.hidden = mission === null;
    if (mission === null) return;
    if (this.#row.dataset['mission'] !== mission.id) this.#row.dataset['mission'] = mission.id;
    setText(this.#name, t(`mission.${mission.id}`));
    const recharge = world.run.recharge > 0;
    setText(this.#progressLabel, t(recharge ? 'mission.nextWave' : 'mission.progress'));
    setText(this.#progress, missionProgress(world, mission));
    const paused = recharge ? 'true' : 'false';
    if (this.#row.dataset['recharge'] !== paused) this.#row.dataset['recharge'] = paused;
    this.#target(missionTarget(world, mission));
  }

  #target(target: Target | null): void {
    const empty = target === null ? 'true' : 'false';
    if (this.#targetItem.dataset['empty'] !== empty) this.#targetItem.dataset['empty'] = empty;
    setText(this.#targetName, target?.name ?? '');
    const retro = this.#sprites.style === 'retro';
    const size = retro ? RETRO_PICTURE : PICTURE;
    const sprite = target === null ? null : this.#sprites.get(target.sprite, target.color, size);
    if (sprite === this.#drawn && this.#picture.width === size) return;
    const ctx = this.#picture.getContext('2d');
    if (ctx === null) return;
    // Setting the size also clears the canvas.
    this.#picture.width = size;
    this.#picture.height = size;
    ctx.imageSmoothingEnabled = !retro;
    if (sprite !== null) ctx.drawImage(sprite, 0, 0, size, size);
    this.#drawn = sprite;
  }
}
