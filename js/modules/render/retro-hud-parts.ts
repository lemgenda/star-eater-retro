/** The pieces of the Retro HUD: plates, icons, slots, bars and round gauges, all on a grid of whole pixels. */
import { RETRO_HUD_ICONS, RETRO_ICON_SIZE, type RetroHudIcon } from './retro-hud-icons.ts';

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

type Ctx = CanvasRenderingContext2D;

const HUD_INK = '#05060f';
export const HUD_SLOT = '#26314d';
/** Side of one drawn pixel. */
export const HUD_PIXEL = 2;

/** A dark plate with a frame whose corners are cut by one pixel. */
export function plate(ctx: Ctx, box: Box, tone: string): void {
  const p = HUD_PIXEL;
  const { x, y, w, h } = box;
  ctx.fillStyle = HUD_INK;
  ctx.fillRect(x + p, y + p, w - 2 * p, h - 2 * p);
  ctx.fillStyle = tone;
  ctx.fillRect(x + p, y, w - 2 * p, p);
  ctx.fillRect(x + p, y + h - p, w - 2 * p, p);
  ctx.fillRect(x, y + p, p, h - 2 * p);
  ctx.fillRect(x + w - p, y + p, p, h - 2 * p);
}

const runsByIcon = new Map<RetroHudIcon, readonly Box[]>();

/** The filled cells of an icon as few rectangles: runs in a row, joined with an equal run right above. */
function iconRuns(name: RetroHudIcon): readonly Box[] {
  const known = runsByIcon.get(name);
  if (known !== undefined) return known;
  const runs: Box[] = [];
  for (const [y, cells] of RETRO_HUD_ICONS[name].entries()) {
    for (const match of cells.matchAll(/#+/g)) {
      const x = match.index;
      const w = match[0].length;
      const above = runs.findIndex((run) => run.x === x && run.w === w && run.y + run.h === y);
      const over = runs[above];
      if (over === undefined) runs.push({ x, y, w, h: 1 });
      else runs[above] = { ...over, h: over.h + 1 };
    }
  }
  runsByIcon.set(name, runs);
  return runs;
}

/** An icon with `unit` pixels per cell, centred on a point. */
export function icon(ctx: Ctx, name: RetroHudIcon, cx: number, cy: number, unit: number, tone: string): void {
  const left = Math.round(cx - (RETRO_ICON_SIZE * unit) / 2);
  const top = Math.round(cy - (RETRO_ICON_SIZE * unit) / 2);
  ctx.fillStyle = tone;
  for (const run of iconRuns(name)) ctx.fillRect(left + run.x * unit, top + run.y * unit, run.w * unit, run.h * unit);
}

/** One slot per possible life or star, the first `lit` of them in colour. */
export function slots(ctx: Ctx, box: Box, name: RetroHudIcon, count: number, lit: number, tone: string): void {
  const pitch = box.w / count;
  const unit = Math.max(1, Math.floor((pitch - 1) / RETRO_ICON_SIZE));
  for (let i = 0; i < count; i += 1) icon(ctx, name, box.x + (i + 0.5) * pitch, box.y + box.h / 2, unit, i < lit ? tone : HUD_SLOT);
}

/** A bar of blocks; `share` runs from 0 to 1. */
export function blocks(ctx: Ctx, box: Box, share: number, tone: string): void {
  const block = 3 * HUD_PIXEL;
  const count = Math.max(1, Math.floor(box.w / block));
  const lit = share > 0 ? Math.max(1, Math.round(share * count)) : 0;
  ctx.fillStyle = tone;
  for (let i = 0; i < count; i += 1) {
    if (i === lit) ctx.fillStyle = HUD_SLOT;
    ctx.fillRect(box.x + i * block, box.y, block - HUD_PIXEL, box.h);
  }
}

/** The stripes and the colour of an element's rank, from css/components/rank-tag.css. */
export function rankSign(tag: HTMLElement): { readonly count: number; readonly tone: string } {
  const style = getComputedStyle(tag);
  return { count: Number(style.getPropertyValue('--stripes')) || 1, tone: style.getPropertyValue('--tone').trim() || '#9aa6c8' };
}

/** Stripes of a rank, one more for each step. */
export function stripes(ctx: Ctx, cx: number, cy: number, count: number, tone: string): void {
  const p = HUD_PIXEL;
  ctx.fillStyle = tone;
  const top = Math.round(cy - (count * 2 * p + 3) / 2);
  for (let i = 0; i < count; i += 1) {
    for (let step = -3; step <= 3; step += 1) ctx.fillRect(Math.round(cx) + step * p, top + i * 2 * p + Math.abs(step), p, p);
  }
}

/** The colour of one cell of a gauge, or null outside it. */
function gaugeCell(dx: number, dy: number, outer: number, charge: number, tone: string, halo: boolean): string | null {
  const distance = Math.hypot(dx, dy);
  if (distance > outer) return null;
  if (distance > outer - 1) return halo ? tone : HUD_SLOT;
  if (distance > outer - 2 || distance <= outer - 5) return HUD_INK;
  const turn = (Math.atan2(dx, -dy) / (2 * Math.PI) + 1) % 1;
  return turn < charge ? tone : HUD_SLOT;
}

/** A ring of pixels that is lit clockwise from the top up to `charge`; `halo` adds an outer line. */
export function gauge(ctx: Ctx, box: Box, charge: number, tone: string, halo: boolean): void {
  const p = HUD_PIXEL;
  const cells = Math.floor(Math.min(box.w, box.h) / p);
  const middle = (cells - 1) / 2;
  for (let row = 0; row < cells; row += 1) {
    // Equal neighbours are one rectangle, so a gauge costs a few calls per row.
    let start = 0;
    let colour: string | null = null;
    for (let col = 0; col <= cells; col += 1) {
      const next = col === cells ? null : gaugeCell(col - middle, row - middle, cells / 2, charge, tone, halo);
      if (next === colour) continue;
      if (colour !== null) {
        ctx.fillStyle = colour;
        ctx.fillRect(box.x + start * p, box.y + row * p, (col - start) * p, p);
      }
      start = col;
      colour = next;
    }
  }
}

export const hudFont = (size: number): string => `${String(size)}px "Press Start 2P", monospace`;

/** Centred text, with a dark outline where it stands on a bar. A count that is too wide loses its spaces. */
export function label(ctx: Ctx, text: string, box: Box, size: number, tone: string, outlined = false): void {
  ctx.font = hudFont(size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const shown = ctx.measureText(text).width > box.w ? text.replace(' / ', '/') : text;
  const x = Math.round(box.x + box.w / 2);
  const y = Math.round(box.y + box.h / 2) + 1;
  if (outlined) {
    ctx.fillStyle = HUD_INK;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 2], [0, -2], [2, 0], [-2, 0]] as const) ctx.fillText(shown, x + dx, y + dy);
  }
  ctx.fillStyle = tone;
  ctx.fillText(shown, x, y);
}
