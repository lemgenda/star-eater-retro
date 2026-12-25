/**
 * Placeholder art for the ship layers that today's sprites do not draw
 * (spec 20.6, Stage 7): engine glow, engine, beam weapon,
 * projectile weapon and shield, built from simple shapes so the layer
 * system can be seen and tested before each style's ship art exists.
 * Everything here draws in ship space: the caller has translated to the
 * ship and rotated by its facing, so x points to the nose.
 *
 * Colour rules (Section 11, D-15, P-17): hull-coloured layers take the
 * hull colour; weapons take the decal colour, or their own colour when no
 * decal is set. A weapon part keeps its shape and a light core, so the
 * colour is only ever the glow. The shield glows in the hull colour with
 * a light core rim, which a dark custom hull cannot hide.
 */
import type { Vec2 } from '../core/vec2.ts';
import type { PlayerState, World } from '../world/types.ts';
import type { ShipLayer } from './ship-layers.ts';
import type { MountTable } from './ship-mounts.ts';
import type { PaintFrame } from './presenter.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import { positionedShipModules } from '../../../shared/ship-mount-geometry.ts';

/** Weapon colours when no decal is set: today's StarBlaster orange and Nose Beam magenta. */
export const WEAPON_COLOUR = { blaster: '#ff9f1c', beam: '#ff4fd8' } as const;
/** The Ion Pulse ring without a colour of its own. */
export const ION_COLOUR = '#7fd4ff';
/** The light cores every player shot, beam and weapon part keeps (D-15). */
export const SHOT_CORE = '#fff6c8';
export const BEAM_CORE = '#fff0fb';
/** The light rim the shield always keeps (P-17). */
export const SHIELD_RIM = '#eaffe0';

/** Shared pixel-native Retro hull painter used by the game and sandbox. Coordinates are normalized ship-space (+x is the nose). */
export function retroHull(ctx: CanvasRenderingContext2D, size: number, color: string, variation: number): void {
  const unit = Math.max(2, Math.round(size / 18));
  const block = (x: number, y: number, w: number, h: number): void => {
    const left = Math.round(x * size / unit) * unit;
    const top = Math.round(y * size / unit) * unit;
    const width = Math.max(unit, Math.round(w * size / unit) * unit);
    const height = Math.max(unit, Math.round(h * size / unit) * unit);
    ctx.fillRect(left, top, width, height);
  };
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.lineWidth = unit;
  block(-0.25, -0.105, 0.57, 0.21);
  block(0.18, -0.07, 0.20, 0.14);
  block(0.34, -0.035, 0.11, 0.07);
  block(-0.18, -0.27, 0.30, 0.16);
  block(-0.18, 0.11, 0.30, 0.16);
  block(-0.31, -0.22, 0.17, 0.12);
  block(-0.31, 0.10, 0.17, 0.12);
  block(-0.39, -0.055, 0.15, 0.11);
  if (variation >= 4) {
    block(-0.24, -0.34, 0.13, 0.08);
    block(-0.24, 0.26, 0.13, 0.08);
  }
  if (variation >= 7) {
    block(-0.04, -0.32, 0.12, 0.07);
    block(-0.04, 0.25, 0.12, 0.07);
  }
  if (variation >= 10) block(0.05, -0.045, 0.20, 0.09);
  ctx.restore();
}

/** The glow colour of a weapon layer: its tint, or the weapon's own colour. */
const weaponGlow = (tint: string | null, weapon: keyof typeof WEAPON_COLOUR): string => tint ?? WEAPON_COLOUR[weapon];

/** `#rrggbb` with an alpha from 0 to 1. */
export function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex.slice(0, 7)}${a}`;
}

/** One player projectile's render-only position and velocity. */
export interface PlayerShotVisual {
  readonly pos: Vec2;
  readonly vel: Vec2;
}

/** Shared StarBlaster tracer used by production and the sandbox. */
export function drawPlayerShot(
  ctx: CanvasRenderingContext2D,
  shot: PlayerShotVisual,
  tint: string | null,
  style: VisualStyleId,
  playerSize: number,
): void {
  const glow = weaponGlow(tint, 'blaster');
  ctx.save();
  ctx.globalCompositeOperation = style === 'retro' ? 'source-over' : 'lighter';
  ctx.lineCap = style === 'retro' ? 'butt' : 'round';
  if (style === 'retro') {
    const px = Math.max(2, Math.round(playerSize / 12));
    ctx.fillStyle = glow;
    ctx.fillRect(Math.round(shot.pos.x / 2) * 2 - px / 2, Math.round(shot.pos.y / 2) * 2 - px / 2, px, px);
  } else {
    const speed = Math.hypot(shot.vel.x, shot.vel.y) || 1;
    const tail = { x: shot.pos.x - (shot.vel.x / speed) * 14, y: shot.pos.y - (shot.vel.y / speed) * 14 };
    ctx.strokeStyle = withAlpha(glow, 0.85);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.lineTo(shot.pos.x, shot.pos.y);
    ctx.stroke();
    ctx.strokeStyle = SHOT_CORE;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

/** Render-only beam geometry; simulation, reach, width and damage stay with the caller. */
export interface BeamVisualSegment {
  readonly from: Vec2;
  readonly to: Vec2;
  readonly width: number;
  /** Optional render-only fade used by the post-fire beam sweep. */
  readonly opacity?: number;
}

/** One line of a beam, in arena units. */
export interface Stroke {
  readonly from: Vec2;
  readonly to: Vec2;
  readonly color: string;
  readonly width: number;
  readonly opacity: number;
  readonly dash?: readonly number[];
}

/** A beam of the player in the smooth styles: a glow, the colour and a light core. */
export function playerBeamStrokes(segment: BeamVisualSegment, tint: string | null): Stroke[] {
  const glow = weaponGlow(tint, 'beam');
  const line = { from: segment.from, to: segment.to, opacity: segment.opacity ?? 1 };
  return [
    { ...line, color: withAlpha(glow, 0.45), width: segment.width + 8 },
    { ...line, color: withAlpha(glow, 0.9), width: segment.width },
    { ...line, color: BEAM_CORE, width: Math.max(2, segment.width / 3) },
  ];
}

/** Shared Nose Beam / Dual Laser visual treatment used by production and the sandbox. */
export function drawBeamSegment(
  ctx: CanvasRenderingContext2D,
  segment: BeamVisualSegment,
  tint: string | null,
  style: VisualStyleId,
): void {
  ctx.save();
  ctx.globalAlpha *= segment.opacity ?? 1;
  ctx.globalCompositeOperation = style === 'retro' ? 'source-over' : 'lighter';
  ctx.lineCap = style === 'retro' ? 'butt' : 'round';
  ctx.beginPath();
  ctx.moveTo(segment.from.x, segment.from.y);
  ctx.lineTo(segment.to.x, segment.to.y);
  if (style === 'retro') {
    ctx.strokeStyle = weaponGlow(tint, 'beam');
    ctx.lineWidth = Math.max(2, Math.round(segment.width / 2) * 2);
    ctx.stroke();
  } else {
    for (const stroke of playerBeamStrokes(segment, tint)) {
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.stroke();
    }
  }
  ctx.restore();
}

const WARN_LEFT = 2;
const WARN_HZ = 2;

/** True during the "off" half of a 2 Hz expiry warning (under the three-flashes limit). */
export const warnOff = (left: number, time: number): boolean => left < WARN_LEFT && Math.floor(time * WARN_HZ * 2) % 2 === 1;

/** The ship blinks while a hit cannot hurt it again. */
export const isBlinking = (world: World, time: number): boolean =>
  world.player.sinceHit < world.config.rules.player.invulnerability && Math.floor(time * 5) % 2 === 0;

/** Share of the shield that is left; full where shields have no points. */
export const shieldIntegrity = ({ health }: PlayerState): number =>
  health === null || health.shieldMax <= 0 ? 1 : Math.min(1, Math.max(0, health.shield / health.shieldMax));

/** Its points give the ring its weight, its level a little more. */
export const shieldWidth = (integrity: number, variation: number): number => 1 + integrity * 3 + Math.max(0, variation - 1) * 0.35;

/** Grows from the base look at variation 1 to the best at 10. */
const grow = (variation: number, base: number, best: number): number => base + ((best - base) * (variation - 1)) / 9;

export function engineGlow(ctx: CanvasRenderingContext2D, layer: ShipLayer, mounts: MountTable, size: number): void {
  const at = mounts.engine;
  const hull = layer.tint ?? WEAPON_COLOUR.blaster;
  const r = size * grow(layer.variation, 0.14, 0.3);
  const x = at.x * size;
  const y = at.y * size;
  const g = ctx.createRadialGradient(x, y, 1, x, y, r);
  g.addColorStop(0, withAlpha(hull, 0.55));
  g.addColorStop(1, withAlpha(hull, 0));
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The nozzle block: larger, with more vents, as the Rear Jets rank grows. */
export function engine(ctx: CanvasRenderingContext2D, layer: ShipLayer, mounts: MountTable, size: number): void {
  const at = mounts.engine;
  const w = size * grow(layer.variation, 0.07, 0.12);
  const h = size * grow(layer.variation, 0.14, 0.26);
  const x = at.x * size;
  const y = at.y * size - h / 2;
  ctx.save();
  ctx.fillStyle = layer.tint ?? WEAPON_COLOUR.blaster;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.lineWidth = 1;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  const vents = Math.ceil(layer.variation / 3);
  for (let i = 1; i <= vents; i++) {
    const vy = y + (h * i) / (vents + 1);
    ctx.beginPath();
    ctx.moveTo(x, vy);
    ctx.lineTo(x + w, vy);
    ctx.stroke();
  }
  ctx.restore();
}

/** A weapon part: a glowing bar along the ship's axis with a light core. */
function barrel(ctx: CanvasRenderingContext2D, at: Vec2, length: number, width: number, glow: string, core: string): void {
  ctx.fillStyle = glow;
  ctx.fillRect(at.x - length * 0.3, at.y - width / 2, length, width);
  ctx.fillStyle = core;
  ctx.fillRect(at.x - length * 0.3, at.y - width / 6, length, width / 3);
}

function mountPoints(layer: ShipLayer, mounts: MountTable, size: number): { id: string; at: Vec2 }[] {
  return positionedShipModules(layer, mounts, size).map((module) => ({
    id: module.id,
    at: { x: module.x, y: module.y },
  }));
}

export function beamWeapon(ctx: CanvasRenderingContext2D, layer: ShipLayer, mounts: MountTable, size: number): void {
  const glow = weaponGlow(layer.tint, 'beam');
  ctx.save();
  for (const { id, at } of mountPoints(layer, mounts, size)) {
    if (id === 'noseEmitter') {
      const r = size * grow(layer.variation, 0.03, 0.055);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = BEAM_CORE;
      ctx.beginPath();
      ctx.arc(at.x, at.y, r / 2, 0, Math.PI * 2);
      ctx.fill();
    } else barrel(ctx, at, size * 0.14, size * 0.045, glow, BEAM_CORE);
  }
  ctx.restore();
}

export function ionCore(ctx: CanvasRenderingContext2D, layer: ShipLayer, size: number, style: VisualStyleId): void {
  const radius = size * grow(layer.variation, 0.025, 0.06);
  const x = -size * 0.04;
  const y = 0;
  ctx.save();
  if (style === 'retro') {
    const unit = Math.max(2, Math.round(size / 36));
    const block = Math.max(unit, Math.round((radius * 2) / unit) * unit);
    ctx.fillStyle = layer.tint ?? '#eaffe0';
    ctx.fillRect(Math.round((x - block / 2) / unit) * unit, Math.round((y - block / 2) / unit) * unit, block, block);
    ctx.fillStyle = '#fff6c8';
    ctx.fillRect(Math.round((x - block / 4) / unit) * unit, Math.round((y - block / 4) / unit) * unit, Math.max(unit, block / 2), Math.max(unit, block / 2));
  } else {
    const tint = layer.tint ?? '#eaffe0';
    ctx.shadowColor = tint;
    ctx.shadowBlur = 5;
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function projectileWeapon(ctx: CanvasRenderingContext2D, layer: ShipLayer, mounts: MountTable, size: number): void {
  const glow = weaponGlow(layer.tint, 'blaster');
  const length = size * grow(layer.variation, 0.1, 0.17);
  ctx.save();
  for (const { at } of mountPoints(layer, mounts, size)) barrel(ctx, at, length, size * 0.035, glow, SHOT_CORE);
  ctx.restore();
}

/**
 * Shared Ion Pulse ring used by the game and sandbox. The envelope controls
 * both opacity and dissipation; Retro stays pixel-weighted while Modern and
 * Futuristic retain a light inner rim.
 */
export function ionPulseRing(
  ctx: CanvasRenderingContext2D,
  at: Vec2,
  radius: number,
  maxRadius: number,
  decal: string,
  style: VisualStyleId,
): void {
  const progress = Math.max(0, Math.min(1, radius / Math.max(1, maxRadius)));
  const envelope = Math.min(1, progress * 2.2, Math.max(0, (1 - progress) * 2.4));
  ctx.save();
  ctx.beginPath();
  ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = withAlpha(decal, envelope * (style === 'retro' ? 0.9 : 0.72));
  ctx.lineWidth = style === 'retro'
    ? Math.max(1, Math.round(2 + progress * 4))
    : 3 + progress * 8;
  ctx.stroke();
  if (style !== 'retro') {
    ctx.beginPath();
    ctx.arc(at.x, at.y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = withAlpha('#ffffff', envelope * 0.85);
    ctx.lineWidth = Math.max(1, style === 'futuristic' ? 2 + progress * 3 : 1.5 + progress * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Style-native shield presentation. Retro and Modern use a clean solid
 * canvas ring; Futuristic shields are supplied by the selected top-down
 * ship artwork and only use this fallback when that preset has no shield.
 * Integrity controls both stroke weight and opacity.
 */
export function shield(
  f: PaintFrame,
  layer: ShipLayer,
  p: Vec2,
  radius: number,
  left: number,
  style: VisualStyleId,
  integrity = 1,
): void {
  const ctx = f.ctx;
  const hull = layer.tint ?? SHIELD_RIM;
  const health = Math.min(1, Math.max(0, integrity));
  if (health <= 0) return;
  const dim = warnOff(left, f.time) ? 0.4 : 1;
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
  const requestedWidth = shieldWidth(health, layer.variation);
  const baseWidth = style === 'retro' ? Math.max(1, Math.round(requestedWidth)) : requestedWidth;
  // The light rim keeps the shield readable around a very dark hull colour.
  ctx.strokeStyle = hull;
  ctx.globalAlpha = health * dim * (style === 'retro' ? 1 : 0.9);
  ctx.lineWidth = baseWidth;
  ctx.stroke();
  ctx.strokeStyle = SHIELD_RIM;
  ctx.globalAlpha = health * dim;
  ctx.lineWidth = Math.max(1, Math.min(baseWidth * 0.4, style === 'retro' ? 2 : 2.5));
  ctx.stroke();
  ctx.restore();
}
