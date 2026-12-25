/**
 * The player's prepared Futuristic weapon effects. Positions below are measured
 * on the art, so the solid part of a shot, the bright core of a beam and the
 * front of a pulse lie where the simulation puts them.
 */
import type { BeamEffect, BlasterEffect, DrawnWeapons, IonEffect } from '../../../shared/weapon-loadout.ts';
import type { Vec2 } from '../core/vec2.ts';
import { drawProjectileArt, type ProjectileArt } from './futuristic-projectile-art.ts';
import type { BeamVisualSegment, PlayerShotVisual } from './ship-module-painter.ts';
import type { SpriteCache } from './sprite-cache.ts';

type Sprites = Pick<SpriteCache, 'image'>;

/** Drawn radius of a shot's body, in arena units: a little over its hit radius, so it stays readable. */
export const SHOT_BODY = 6;

const SHOTS: Readonly<Record<BlasterEffect, Omit<ProjectileArt, 'sprite'>>> = {
  bullet: { flight: [{ x: 128, y: 165, r: 22 }, { x: 126, y: 188, r: 28 }], hit: [0.47, 0.51, 0.5, 0.52] },
  flaming: { flight: [{ x: 128, y: 150, r: 28 }, { x: 127, y: 165, r: 40 }], hit: [0.51, 0.49, 0.5, 0.52] },
  alien: { flight: [{ x: 128, y: 145, r: 18 }, { x: 127, y: 150, r: 28 }], hit: [0.49, 0.49, 0.5, 0.52] },
  present: { flight: [{ x: 129, y: 158, r: 28 }, { x: 128, y: 170, r: 34 }], hit: [0.51, 0.49, 0.5, 0.5] },
};

export const playerShotArt = (effect: BlasterEffect): ProjectileArt => ({ sprite: `player-shot-${effect}`, ...SHOTS[effect] });

/** Starts loading the effects of the ship, so the first shot already shows its own art. */
export function requestPlayerFire(sprites: Sprites, { blaster, beams, ion }: DrawnWeapons): void {
  for (const id of [`shot-${blaster.effect}`, ...beams.map((beam) => `beam-${beam.effect}`), `burst-${ion.effect}`]) sprites.image(`player-${id}`);
}

/** Drawn edge of the gift icon Santa fires in Modern, in arena units. */
export const GIFT_SIZE = 16;

/** Draws the gift upright; false while the icon is not loaded. */
export function drawGift(ctx: CanvasRenderingContext2D, sprites: Sprites, at: Vec2): boolean {
  const gift = sprites.image('player-shot-present');
  if (gift === null) return false;
  ctx.drawImage(gift, at.x - GIFT_SIZE / 2, at.y - GIFT_SIZE / 2, GIFT_SIZE, GIFT_SIZE);
  return true;
}

/** Draws a shot; false while its sheet is missing. */
export function drawPlayerShotArt(ctx: CanvasRenderingContext2D, sprites: Sprites, effect: BlasterEffect, shot: PlayerShotVisual, time: number, reducedMotion: boolean): boolean {
  const heading = Math.atan2(shot.vel.y, shot.vel.x);
  return drawProjectileArt(ctx, sprites, playerShotArt(effect), { ...shot.pos, radius: SHOT_BODY, heading, age: time }, reducedMotion);
}

/** Height of one of the ten beam sizes in a sheet, in source pixels. */
const BEAM_ROW = 128;
/** First and last source row of the bright core, for each of the ten sizes. */
const BEAM_CORES: Readonly<Record<BeamEffect, readonly (readonly [number, number])[]>> = {
  plasma: [[54, 63], [57, 69], [57, 69], [56, 71], [49, 67], [52, 73], [46, 70], [43, 70], [40, 70], [53, 86]],
  alien: [[60, 65], [61, 67], [58, 65], [57, 73], [55, 67], [53, 75], [52, 77], [49, 77], [48, 81], [50, 81]],
  'xmas-green': [[62, 65], [60, 66], [58, 66], [57, 69], [57, 68], [56, 69], [55, 69], [53, 71], [49, 73], [33, 61]],
  'xmas-red': [[61, 66], [60, 68], [58, 70], [57, 73], [55, 73], [55, 74], [54, 75], [52, 78], [50, 80], [48, 83]],
};

/** The rounded start of a beam reaches at least this far back, to the nose of the drawn ship (arena units). */
const BEAM_START = 8;
/** Length of one slice of that start, in arena units: short enough to look round. */
const START_SLICE = 0.7;

/** Draws a beam at `size` 1 to 10 with its core as wide as the beam and a round start behind its origin; false while its sheet is missing. */
export function drawPlayerBeamArt(ctx: CanvasRenderingContext2D, sprites: Sprites, effect: BeamEffect, segment: BeamVisualSegment, size: number): boolean {
  const sheet = sprites.image(`player-beam-${effect}`);
  if (sheet === null) return false;
  const row = Math.min(BEAM_CORES[effect].length, Math.max(1, Math.floor(size))) - 1;
  const [top, bottom] = BEAM_CORES[effect][row] ?? [60, 68];
  const scale = segment.width / (bottom - top + 1);
  const tile = sheet.naturalWidth * scale;
  const length = Math.hypot(segment.to.x - segment.from.x, segment.to.y - segment.from.y);
  ctx.save();
  ctx.globalAlpha *= segment.opacity ?? 1;
  ctx.translate(segment.from.x, segment.from.y);
  ctx.rotate(Math.atan2(segment.to.y - segment.from.y, segment.to.x - segment.from.x));
  const middle = (top + bottom + 1) / 2;
  const start = Math.max(BEAM_START, segment.width / 2);
  const slices = length > 0 ? Math.ceil(start / START_SLICE) : 0;
  for (let i = slices; i > 0; i--) {
    const step = start / slices;
    const height = scale * Math.sqrt(1 - ((i - 0.5) / slices) ** 2);
    // The first columns of the art mirrored, so that no seam shows where the beam begins.
    ctx.drawImage(
      sheet,
      ((i - 1) * step) / scale, row * BEAM_ROW, step / scale, BEAM_ROW,
      -i * step, -middle * height, step, BEAM_ROW * height,
    );
  }
  for (let x = 0, mirrored = false; x < length; x += tile, mirrored = !mirrored) {
    const part = Math.min(1, (length - x) / tile);
    ctx.save();
    ctx.translate(x, 0);
    // The ends of the art do not match, so every second piece runs backwards.
    if (mirrored) ctx.scale(-1, 1);
    ctx.drawImage(
      sheet,
      mirrored ? sheet.naturalWidth * (1 - part) : 0, row * BEAM_ROW, sheet.naturalWidth * part, BEAM_ROW,
      mirrored ? -tile * part : 0, -middle * scale, tile * part, BEAM_ROW * scale,
    );
    ctx.restore();
  }
  ctx.restore();
  return true;
}

/** Radius of the ring in each of the six frames, in source pixels of a 512 px frame. */
const RING_RADII: Readonly<Record<IonEffect, readonly number[]>> = {
  void: [79, 113, 135, 148, 154, 151],
  ion: [78, 114, 134, 147, 153, 155],
  electric: [75, 111, 130, 141, 147, 146],
  fire: [74, 108, 124, 134, 141, 142],
  ice: [75, 106, 124, 137, 139, 140],
  wreath: [155, 155, 155, 162, 166, 163],
};
const RING_FRAME = 512;
/** Reduce motion shows this full ring all the way and fades it. */
const STILL_RING = 2;

/** Draws the Ion Pulse with its ring on the front that hits; false while its sheet is missing. */
export function drawPlayerBurstArt(ctx: CanvasRenderingContext2D, sprites: Sprites, effect: IonEffect, at: Vec2, radius: number, maxRadius: number, reducedMotion: boolean): boolean {
  const sheet = sprites.image(`player-burst-${effect}`);
  if (sheet === null) return false;
  const radii = RING_RADII[effect];
  const progress = Math.max(0, Math.min(1, radius / Math.max(1, maxRadius)));
  const frame = reducedMotion ? STILL_RING : Math.min(radii.length - 1, Math.floor(progress * radii.length));
  const cell = sheet.naturalHeight;
  const size = (RING_FRAME * radius) / (radii[frame] ?? RING_FRAME / 4);
  ctx.save();
  if (reducedMotion) ctx.globalAlpha *= 1 - progress;
  ctx.drawImage(sheet, frame * cell, 0, cell, cell, at.x - size / 2, at.y - size / 2, size, size);
  ctx.restore();
  return true;
}
