/**
 * Prepared art of the boss attacks in Futuristic. A sheet has six square
 * frames: the warning, the attack and what is left of it. The art stays inside
 * the shape that hurts, so the picture never promises a safe place that is
 * not one or a danger that is not there; `arena-presenter.ts` draws the warning
 * pattern and the edge over it. The last frame is played after the hazard is
 * gone, because it looks harmless.
 */
import { isHazardLive } from '../combat/spawn.ts';
import type { BossAttackId } from '../config/schemas.ts';
import type { BeamState, BossState, EnemyState, EntityId, HazardKind, HazardShape, HazardState, World } from '../world/types.ts';
import { drawStrip } from './futuristic-beam-art.ts';
import type { DrawFrame } from './presenter.ts';
import type { SpriteCache } from './sprite-cache.ts';

type Images = Pick<SpriteCache, 'image'>;

interface Sheet {
  readonly sprite: string;
  /** Share of the cell the full effect fills, measured on the art: that part is as wide as the hazard. */
  readonly fill: number;
  readonly warning: readonly number[];
  readonly live: readonly number[];
}

const END_FRAME = 5;
const END_SECONDS = 0.4;
const WARNING_ALPHA = 0.55;

/** The sheet of each hazard; the sweep is a strip and the tentacle has no prepared art. */
export const HAZARD_SHEETS: Readonly<Partial<Record<HazardKind, Sheet>>> = {
  orbital: { sprite: 'boss-fx-orbital-strike', fill: 0.83, warning: [0, 1], live: [2, 3, 4] },
  laserLane: { sprite: 'boss-fx-machine-laser-grid', fill: 0.86, warning: [0], live: [1, 2, 3, 4] },
  toxicCloud: { sprite: 'boss-fx-biohazard-toxic-cloud', fill: 0.66, warning: [0, 1], live: [2, 3, 4] },
  acidDrop: { sprite: 'boss-fx-biohazard-acid-puddle', fill: 0.72, warning: [0], live: [1, 2, 3] },
  voidBlast: { sprite: 'boss-fx-cosmic-void-blast', fill: 0.66, warning: [0, 1, 2], live: [3, 4] },
  blackHole: { sprite: 'boss-fx-cosmic-black-hole', fill: 0.7, warning: [0], live: [1, 2, 3, 4] },
};

const SWEEP = { sprite: 'boss-fx-reaper-sweep-beam', core: 48, row: 64 };
const RAY = { sprite: 'boss-fx-cosmic-ray', core: 20, row: 64 };
/** One arm of the rotating lasers, cut from the fullest frame of its sheet, in shares of the cell; `core` is its bright middle. */
const LASER = { sprite: 'boss-fx-machine-rotating-lasers', x: 3.383, y: 0.117, width: 0.242, height: 0.164, core: 0.078 };
const SPIRAL = { sprite: 'boss-fx-death-spiral', frame: 4, scale: 1.9, turn: 3 };
const POD = { sprite: 'boss-fx-biohazard-summon-pod', frames: [0, 1, 2, 3, 4], scale: 2 };
const EYE = { sprite: 'boss-fx-cosmic-eye', size: 64 };
const WARP = { sprite: 'boss-fx-cosmic-reality-warp', frames: [0, 1, 2, 3, 4, 5], seconds: 0.9, size: 260 };

/** What a boss needs for its attacks, so it is loaded before the first one. */
const ATTACK_SPRITES: Readonly<Partial<Record<BossAttackId, readonly string[]>>> = {
  orbitalStrike: ['boss-fx-orbital-strike'],
  reaperSweep: [SWEEP.sprite],
  deathSpiral: [SPIRAL.sprite],
  rotatingLasers: [LASER.sprite],
  laserGrid: ['boss-fx-machine-laser-grid'],
  summon: [POD.sprite],
  toxicClouds: ['boss-fx-biohazard-toxic-cloud'],
  acidRain: ['boss-fx-biohazard-acid-puddle'],
  cosmicRay: [RAY.sprite],
  voidBlast: ['boss-fx-cosmic-void-blast'],
  blackHole: ['boss-fx-cosmic-black-hole', EYE.sprite],
  realityWarp: [WARP.sprite],
};

export const bossArtIds = (boss: Pick<BossState, 'def'>): readonly string[] =>
  boss.def.phases.flatMap((phase) => phase.attacks.flatMap(({ attack }) => ATTACK_SPRITES[attack] ?? []));

/** The two frames shown at `t` (0 to 1) and how far the second one has come in. */
export function framesAt(frames: readonly number[], t: number): { readonly from: number; readonly to: number; readonly mix: number } {
  const place = Math.min(1, Math.max(0, t)) * (frames.length - 1);
  const index = Math.floor(place);
  const from = frames[index] ?? 0;
  return { from, to: frames[index + 1] ?? from, mix: place - index };
}

/** Draws the sheet's picture at `t`, centred, `size` units across. */
function drawFrames(ctx: CanvasRenderingContext2D, image: HTMLImageElement, frames: readonly number[], t: number, x: number, y: number, size: number, alpha: number): void {
  const { from, to, mix } = framesAt(frames, t);
  // Frames are square, and the sheets come in two sizes.
  const cell = image.naturalHeight;
  for (const [frame, share] of [[from, 1 - mix], [to, mix]] as const) {
    if (share <= 0) continue;
    ctx.globalAlpha = alpha * share;
    ctx.drawImage(image, frame * cell, 0, cell, cell, x - size / 2, y - size / 2, size, size);
  }
}

/** The sheet's picture inside `shape`: one in a circle, a column of them in a lane. */
function drawShape(ctx: CanvasRenderingContext2D, image: HTMLImageElement, sheet: Sheet, shape: HazardShape, frames: readonly number[], t: number, alpha: number): void {
  if (shape.type === 'band') return;
  ctx.save();
  ctx.beginPath();
  if (shape.type === 'circle') {
    ctx.arc(shape.x, shape.y, shape.r, 0, Math.PI * 2);
    ctx.clip();
    drawFrames(ctx, image, frames, t, shape.x, shape.y, (shape.r * 2) / sheet.fill, alpha);
  } else {
    ctx.rect(shape.x, shape.y, shape.w, shape.h);
    ctx.clip();
    for (let y = shape.y + shape.w / 2; y < shape.y + shape.h + shape.w / 2; y += shape.w) {
      drawFrames(ctx, image, frames, t, shape.x + shape.w / 2, y, shape.w / sheet.fill, alpha);
    }
  }
  ctx.restore();
}

function drawSweep(ctx: CanvasRenderingContext2D, sprites: Images, shape: HazardShape, width: number): boolean {
  if (shape.type !== 'band') return false;
  const image = sprites.image(SWEEP.sprite);
  if (image === null) return false;
  const after = shape.gapX + shape.gapW;
  for (const [x, length] of [[0, shape.gapX], [after, width - after]] as const) {
    drawStrip(ctx, image, { x, y: shape.y }, 0, length, shape.h / SWEEP.core, SWEEP.row);
  }
  return true;
}

function drawLaser(ctx: CanvasRenderingContext2D, image: HTMLImageElement, b: BeamState): void {
  const cell = image.naturalHeight;
  const scale = b.width / LASER.core;
  const step = LASER.height * scale;
  ctx.save();
  ctx.translate(b.origin.x, b.origin.y);
  ctx.rotate(b.angle - Math.PI / 2);
  let flipped = false;
  for (let y = 0; y < b.length; y += step) {
    const part = Math.min(1, (b.length - y) / step);
    ctx.save();
    // Every second piece is mirrored, so the pieces meet without a seam.
    ctx.translate(0, flipped ? y + step * part : y);
    if (flipped) ctx.scale(1, -1);
    const top = flipped ? LASER.y + LASER.height * (1 - part) : LASER.y;
    ctx.drawImage(image, LASER.x * cell, top * cell, LASER.width * cell, LASER.height * part * cell, (-LASER.width * scale) / 2, 0, LASER.width * scale, step * part);
    ctx.restore();
    flipped = !flipped;
  }
  ctx.restore();
}

/** A live boss beam; false while it has no prepared image. */
export function drawBossBeam(ctx: CanvasRenderingContext2D, sprites: Images, b: BeamState): boolean {
  if (b.kind === 'enemy') return false;
  const image = sprites.image(b.kind === 'rotLaser' ? LASER.sprite : RAY.sprite);
  if (image === null) return false;
  if (b.kind === 'rotLaser') drawLaser(ctx, image, b);
  else drawStrip(ctx, image, b.origin, b.angle, b.length, b.width / RAY.core, RAY.row);
  return true;
}

/** The swirl behind a boss while it throws the death spiral. */
export function drawBossSpiral(f: DrawFrame, sprites: Images, b: BossState, p: { readonly x: number; readonly y: number }): void {
  if (b.running?.id !== 'deathSpiral') return;
  const image = sprites.image(SPIRAL.sprite);
  if (image === null) return;
  f.ctx.save();
  f.ctx.translate(p.x, p.y);
  if (!f.reducedMotion) f.ctx.rotate(f.time * SPIRAL.turn);
  drawFrames(f.ctx, image, [SPIRAL.frame], 0, 0, 0, b.def.size * SPIRAL.scale, 0.8);
  f.ctx.restore();
}

/** The pod a summoned enemy hatches from; `t` is 0 to 1 over its arrival. */
export function drawSummonPod(f: DrawFrame, sprites: Images, e: Pick<EnemyState, 'summoned' | 'def'>, p: { readonly x: number; readonly y: number }, t: number): void {
  if (!e.summoned) return;
  const image = sprites.image(POD.sprite);
  if (image === null) return;
  f.ctx.save();
  drawFrames(f.ctx, image, POD.frames, f.reducedMotion ? 0.25 : t, p.x, p.y, e.def.size * POD.scale, 1);
  f.ctx.restore();
}

export function drawBossEye(ctx: CanvasRenderingContext2D, sprites: Images, p: { readonly x: number; readonly y: number }): boolean {
  const image = sprites.image(EYE.sprite);
  if (image === null) return false;
  ctx.drawImage(image, p.x - EYE.size / 2, p.y - EYE.size / 2, EYE.size, EYE.size);
  return true;
}

/** Hazards in their prepared art, with what the screen must remember: hazards that just ended and the start of a warp. */
export class BossArt {
  readonly #sprites: Images;
  /** Live hazards of the last frame. */
  #live = new Map<EntityId, HazardState>();
  #ending: { readonly kind: HazardKind; readonly shape: HazardShape; left: number }[] = [];
  #warped = 0;
  #warpAge = WARP.seconds;

  constructor(sprites: Images) {
    this.#sprites = sprites;
  }

  reset(): void {
    this.#live.clear();
    this.#ending = [];
    this.#warped = 0;
    this.#warpAge = WARP.seconds;
  }

  /** Once per frame, before the hazards: loads what the bosses need and draws the endings and the warp. */
  begin(f: DrawFrame, world: World): void {
    for (const boss of world.bosses) for (const id of bossArtIds(boss)) this.#sprites.image(id);
    this.#endings(f, world);
    this.#warp(f, world);
  }

  #endings(f: DrawFrame, world: World): void {
    const live = new Map(world.hazards.filter((h) => !h.dead && isHazardLive(h)).map((h) => [h.id, h]));
    for (const [id, h] of this.#live) if (!live.has(id)) this.#ending.push({ kind: h.kind, shape: { ...h.shape }, left: END_SECONDS });
    this.#live = live;
    for (const end of this.#ending) {
      const sheet = HAZARD_SHEETS[end.kind];
      const image = sheet === undefined ? null : this.#sprites.image(sheet.sprite);
      if (sheet !== undefined && image !== null) drawShape(f.ctx, image, sheet, end.shape, [END_FRAME], 0, end.left / END_SECONDS);
      end.left -= f.dt;
    }
    this.#ending = this.#ending.filter((end) => end.left > 0);
  }

  #warp(f: DrawFrame, world: World): void {
    const { warped } = world.player;
    if (warped > this.#warped) this.#warpAge = 0;
    this.#warped = warped;
    if (this.#warpAge >= WARP.seconds) return;
    const image = this.#sprites.image(WARP.sprite);
    if (image !== null) {
      const t = this.#warpAge / WARP.seconds;
      const p = f.at(world.player);
      f.ctx.save();
      // The art reaches the edge of its cell; a round edge hides the straight cut.
      f.ctx.beginPath();
      f.ctx.arc(p.x, p.y, WARP.size / 2, 0, Math.PI * 2);
      f.ctx.clip();
      drawFrames(f.ctx, image, f.reducedMotion ? [1] : WARP.frames, t, p.x, p.y, WARP.size, f.reducedMotion ? 1 - t : 1);
      f.ctx.restore();
    }
    this.#warpAge += f.dt;
  }

  /** One hazard; false while it has no prepared image. */
  hazard(f: DrawFrame, h: HazardState): boolean {
    if (h.kind === 'sweep') return isHazardLive(h) && drawSweep(f.ctx, this.#sprites, h.shape, f.width);
    const sheet = HAZARD_SHEETS[h.kind];
    const image = sheet === undefined ? null : this.#sprites.image(sheet.sprite);
    if (sheet === undefined || image === null) return false;
    const live = isHazardLive(h);
    const t = live ? (h.age - h.telegraph) / h.active : h.age / h.telegraph;
    drawShape(f.ctx, image, sheet, h.shape, live ? sheet.live : sheet.warning, f.reducedMotion ? 0.5 : t, live ? 1 : WARNING_ALPHA);
    return true;
  }
}
