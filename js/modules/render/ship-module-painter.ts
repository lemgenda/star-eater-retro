/**
 * Placeholder art for the ship layers that today's sprites do not draw
 * (spec 20.6, prompt pack Stage 7): engine glow, engine, beam weapon,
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
import type { ShipLayer } from './ship-layers.ts';
import type { MountTable } from './ship-mounts.ts';
import type { PaintFrame } from './presenter.ts';

/** Weapon colours when no decal is set: today's StarBlaster orange and Nose Beam magenta. */
export const WEAPON_COLOUR = { blaster: '#ff9f1c', beam: '#ff4fd8' } as const;
/** The light cores every player shot, beam and weapon part keeps (D-15). */
export const SHOT_CORE = '#fff6c8';
export const BEAM_CORE = '#fff0fb';
/** The light rim the shield always keeps (P-17). */
export const SHIELD_RIM = '#eaffe0';

/** The glow colour of a weapon layer: its tint, or the weapon's own colour. */
export const weaponGlow = (tint: string | null, weapon: keyof typeof WEAPON_COLOUR): string => tint ?? WEAPON_COLOUR[weapon];

/** `#rrggbb` with an alpha from 0 to 1. */
export function withAlpha(hex: string, alpha: number): string {
  const a = Math.round(Math.min(1, Math.max(0, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `${hex.slice(0, 7)}${a}`;
}

const WARN_LEFT = 2;
const WARN_HZ = 2;

/** True during the "off" half of a 2 Hz expiry warning (under the three-flashes limit). */
export const warnOff = (left: number, time: number): boolean => left < WARN_LEFT && Math.floor(time * WARN_HZ * 2) % 2 === 1;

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
  return layer.modules.flatMap((m) => {
    const points = (mounts.modules as Readonly<Record<string, readonly Vec2[] | undefined>>)[m.id] ?? [];
    return points.map((p) => ({ id: m.id, at: { x: p.x * size, y: p.y * size } }));
  });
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

export function projectileWeapon(ctx: CanvasRenderingContext2D, layer: ShipLayer, mounts: MountTable, size: number): void {
  const glow = weaponGlow(layer.tint, 'blaster');
  const length = size * grow(layer.variation, 0.1, 0.17);
  ctx.save();
  for (const { at } of mountPoints(layer, mounts, size)) barrel(ctx, at, length, size * 0.035, glow, SHOT_CORE);
  ctx.restore();
}

/**
 * The shield: a hull-coloured glow and ring with a light core rim, two
 * counter-rotating dashed rings and a sweep. It thickens with the
 * Capacitor's variation. Reduced motion stops the turning and the pulse.
 */
export function shield(f: PaintFrame, layer: ShipLayer, p: Vec2, radius: number, left: number): void {
  const ctx = f.ctx;
  const hull = layer.tint ?? SHIELD_RIM;
  const t = f.reducedMotion ? 0 : f.time;
  const dim = warnOff(left, f.time) ? 0.4 : 1;
  const r = radius + Math.sin(t * 5) * 1.5;
  ctx.save();
  const fill = ctx.createRadialGradient(p.x, p.y, r * 0.35, p.x, p.y, r);
  fill.addColorStop(0, withAlpha(hull, 0));
  fill.addColorStop(0.85, withAlpha(hull, 0.14 * dim));
  fill.addColorStop(1, withAlpha(hull, 0.32 * dim));
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = hull;
  ctx.shadowBlur = 16 + Math.sin(t * 3) * 6;
  ctx.globalAlpha = dim;
  ctx.strokeStyle = hull;
  ctx.lineWidth = grow(layer.variation, 4, 8);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = SHIELD_RIM;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = withAlpha(SHIELD_RIM, 0.8);
  for (const [inset, dir, dash] of [
    [6, 1, [10, 7]],
    [11, -1, [4, 9]],
  ] as const) {
    ctx.setLineDash(dash);
    ctx.lineDashOffset = dir * t * 40;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r - inset, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = withAlpha(SHIELD_RIM, 0.9);
  ctx.lineWidth = 4;
  const sweep = t * 3;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, sweep, sweep + 0.6);
  ctx.stroke();
  ctx.restore();
}
