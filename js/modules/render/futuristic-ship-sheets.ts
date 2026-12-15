/**
 * The four fixed Futuristic ship designs from the sandbox's 10 x 6 PNG
 * sprite sheets. Each design has top-down, left-bank and right-bank views.
 * The sheet rows are hull, shield, engine, projectile weapon, beam weapon
 * and ion core; columns 1 to 10 are the visual upgrade tiers.
 */
import type { FuturisticShipDesign } from '../../../shared/ship-designs.ts';

const FILES = import.meta.glob<string>('../../../sandbox/assets/*.png', { query: '?url', import: 'default', eager: true });

export type ShipSheetView = 'top' | 'left' | 'right';

interface ProcessedSheet {
  readonly canvas: HTMLCanvasElement;
  readonly minX: number;
  readonly minY: number;
  readonly gridW: number;
  readonly gridH: number;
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
  if (entry === undefined) throw new Error(`Missing Futuristic ship sheet: ${name}`);
  return entry[1];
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
      const visible = data[i + 3]! > 20 && Math.max(data[i]!, data[i + 1]!, data[i + 2]!) > 20;
      if (visible) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      } else data[i + 3] = 0;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  if (maxX < minX || maxY < minY) throw new Error(`Futuristic ship sheet has no visible pixels: ${name}`);
  return { canvas, minX, minY, gridW: maxX - minX + 1, gridH: maxY - minY + 1 };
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
  yOffset = 0,
  mirrorX = false,
): void {
  const cellW = sheet.gridW / 10;
  const cellH = sheet.gridH / 6;
  const column = Math.max(0, Math.min(9, Math.floor(variation) - 1));
  const sx = sheet.minX + column * cellW;
  const sy = sheet.minY + row * cellH;
  ctx.save();
  if (mirrorX) ctx.scale(-1, 1);
  ctx.drawImage(sheet.canvas, sx, sy, cellW, cellH, -size / 2, -size / 2 + yOffset, size, size);
  ctx.restore();
}