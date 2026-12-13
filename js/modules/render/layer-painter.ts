/**
 * Placeholder art for the modular ship's procedural layers (prompt pack
 * Stage 7, step 4): engine nacelles, the beam emitters and the blaster
 * barrels, drawn at the style's mounts in ship space. Each grows a
 * little with its variation, so the system can be seen and tested before
 * the final art. Weapons take the decal colour on a fixed shape with a
 * light core (D-15); with no decal they take a neutral weapon colour.
 */
import type { Vec2 } from '../core/vec2.ts';
import type { MountTable, MountId } from './ship-mounts.ts';
import type { ShipLayer } from './ship-layers.ts';

/** Weapons without a decal colour (D-15: the core stays light whatever the colour). */
export const WEAPON_DEFAULT = '#9fe8ff';
const CORE = '#ffffff';
const EDGE = 'rgba(0, 0, 0, 0.55)';

export interface ShipSpace {
  readonly ctx: CanvasRenderingContext2D;
  readonly pos: Vec2;
  readonly facing: number;
  /** The ship's size in pixels; mounts are in ship sizes. */
  readonly size: number;
  readonly mounts: MountTable;
}

function atMounts(s: ShipSpace, ids: readonly MountId[], draw: (x: number, y: number) => void): void {
  const ctx = s.ctx;
  ctx.save();
  ctx.translate(s.pos.x, s.pos.y);
  ctx.rotate(s.facing);
  for (const id of ids) {
    const m = s.mounts[id];
    draw(m.x * s.size, m.y * s.size);
  }
  ctx.restore();
}

function bar(ctx: CanvasRenderingContext2D, x: number, y: number, length: number, width: number, colour: string): void {
  ctx.fillStyle = colour;
  ctx.strokeStyle = EDGE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(x - length / 2, y - width / 2, length, width);
  ctx.fill();
  ctx.stroke();
}

/** Twin nacelles at the engine nozzle, wider with every Rear Jets variation. */
export function paintEngine(s: ShipSpace, layer: ShipLayer, hull: string): void {
  const spread = s.size * (0.1 + 0.01 * layer.variation);
  const length = s.size * 0.18;
  const width = s.size * (0.08 + 0.006 * layer.variation);
  atMounts(s, layer.mounts, (x, y) => {
    bar(s.ctx, x + length / 4, y - spread, length, width, hull);
    bar(s.ctx, x + length / 4, y + spread, length, width, hull);
  });
}

/** Beam emitters: a ring in the decal colour around a light core, brighter while firing. */
export function paintBeamWeapon(s: ShipSpace, layer: ShipLayer, weapon: string): void {
  const r = s.size * (0.05 + 0.004 * layer.variation);
  const ctx = s.ctx;
  atMounts(s, layer.mounts, (x, y) => {
    ctx.fillStyle = weapon;
    ctx.strokeStyle = EDGE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = CORE;
    ctx.globalAlpha = layer.animation === 'firing' ? 1 : 0.7;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  });
}

/** Blaster barrels: a bar in the decal colour with a light core line, longer with every variation. */
export function paintProjectileWeapon(s: ShipSpace, layer: ShipLayer, weapon: string): void {
  const length = s.size * (0.14 + 0.008 * layer.variation);
  const width = s.size * 0.06;
  atMounts(s, layer.mounts, (x, y) => {
    bar(s.ctx, x, y, length, width, weapon);
    bar(s.ctx, x, y, length * 0.8, width * 0.3, CORE);
  });
}
