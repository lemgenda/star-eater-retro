/**
 * The four fixed Futuristic ship designs from the sandbox's 10 x 6 PNG
 * sprite sheets. Each design has top-down, left-bank and right-bank views.
 * The sheet rows are hull, shield, engine, projectile weapon, beam weapon
 * and ion core; columns 1 to 10 are the visual upgrade tiers.
 */
import type { FuturisticShipDesign } from '../../../shared/ship-designs.ts';

const FILES = import.meta.glob<string>('../../../sandbox/assets/*.png', { query: '?url', import: 'default', eager: true });

export type ShipSheetView = 'top' | 'left' | 'right';

export interface ProcessedSheet {
  readonly canvas: HTMLCanvasElement;
  readonly minX: number;
  readonly minY: number;
  readonly gridW: number;
  readonly gridH: number;
  readonly centers: readonly (readonly { ox: number; oy: number }[])[];
}

const PREFIX: Readonly<Record<FuturisticShipDesign, string>> = {
  white: 'sheet',
  black: 'sheet_black_gold',
  blue: 'sheet_blue_orange',
  cherry: 'sheet_cherry_chrome',
};

function filename(design: FuturisticShipDesign, view: ShipSheetView): string {
  const prefix = PREFIX[design];
  if (view === 'top') return prefix === 'sheet' ? 'sheet_topdown.png' : `${prefix}_topdown.png`;
  return prefix === 'sheet' ? `sheet_bank_${view}.png` : `${prefix}_bank_${view}.png`;
}

function imageUrl(name: string): string {
  const entry = Object.entries(FILES).find(([path]) => path.endsWith(`/${name}`));
  const url = entry?.[1];
  if (url === undefined) throw new Error(`Missing Futuristic ship sheet: ${name}`);
  return url;
}

async function processSheet(name: string): Promise<ProcessedSheet> {
  const image = new Image();
  image.decoding = 'async';
  image.src = imageUrl(name);
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Canvas 2D is not available for the Futuristic ship sheet');
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = pixels.data;
  let minX = canvas.width, minY = canvas.height, maxX = -1, maxY = -1;
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4;
      const alpha = data[i + 3] ?? 0;
      const red = data[i] ?? 0;
      const green = data[i + 1] ?? 0;
      const blue = data[i + 2] ?? 0;
      const visible = alpha > 20 && Math.max(red, green, blue) > 24;
      if (visible) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      } else data[i + 3] = 0;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  if (maxX < minX || maxY < minY) throw new Error(`Futuristic ship sheet has no visible pixels: ${name}`);
  const gridW = maxX - minX + 1;
  const gridH = maxY - minY + 1;
  const cellW = gridW / 10;
  const cellH = gridH / 6;
  const centers = Array.from({ length: 6 }, (_, row) => Array.from({ length: 10 }, (_, column) => {
    const sx = Math.floor(minX + column * cellW);
    const sy = Math.floor(minY + row * cellH);
    const sw = Math.max(1, Math.floor(cellW));
    const sh = Math.max(1, Math.floor(cellH));
    const cell = ctx.getImageData(sx, sy, sw, sh).data;
    let left = sw, top = sh, right = -1, bottom = -1;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        if ((cell[(y * sw + x) * 4 + 3] ?? 0) > 25) {
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
      }
    }
    return right < left || bottom < top ? { ox: 0, oy: 0 } : {
      ox: ((left + right) * 0.5 - sw * 0.5) / sw,
      oy: ((top + bottom) * 0.5 - sh * 0.5) / sh,
    };
  }));
  return { canvas, minX, minY, gridW, gridH, centers };
}

export class FuturisticShipSheets {
  readonly #loaded = new Map<string, ProcessedSheet>();
  readonly #pending = new Map<string, Promise<ProcessedSheet>>();

  async load(design: FuturisticShipDesign): Promise<void> {
    await Promise.all((['top', 'left', 'right'] as const).map((view) => this.#sheet(design, view)));
  }

  get(design: FuturisticShipDesign, view: ShipSheetView): ProcessedSheet | null {
    return this.#loaded.get(`${design}:${view}`) ?? null;
  }

  #sheet(design: FuturisticShipDesign, view: ShipSheetView): Promise<ProcessedSheet> {
    const key = `${design}:${view}`;
    const loaded = this.#loaded.get(key);
    if (loaded !== undefined) return Promise.resolve(loaded);
    const pending = this.#pending.get(key);
    if (pending !== undefined) return pending;
    const task = processSheet(filename(design, view)).then((sheet) => {
      this.#loaded.set(key, sheet);
      this.#pending.delete(key);
      return sheet;
    }, (error: unknown) => {
      this.#pending.delete(key);
      throw error;
    });
    this.#pending.set(key, task);
    return task;
  }
}

/** Draw one of the sheet's 10 columns in one of its six rows. */
export function drawFuturisticSheetLayer(
  ctx: CanvasRenderingContext2D,
  sheet: ProcessedSheet,
  row: number,
  variation: number,
  size: number,
  xOffset = 0,
  yOffset = 0,
): void {
  const cellW = sheet.gridW / 10;
  const cellH = sheet.gridH / 6;
  const column = Math.max(0, Math.min(9, Math.floor(variation) - 1));
  const sx = sheet.minX + column * cellW;
  const sy = sheet.minY + row * cellH;
  const center = sheet.centers[row]?.[column] ?? { ox: 0, oy: 0 };
  ctx.save();
  ctx.drawImage(sheet.canvas, sx, sy, cellW, cellH, -size / 2 - center.ox * size + xOffset, -size / 2 - center.oy * size + yOffset, size, size);
  ctx.restore();
}
