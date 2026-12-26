/**
 * Futuristic presets are single top-down 10 x 6 layered sheets.
 * Rows are hull, shield, engine, projectile weapon, beam weapon and ion core;
 * each row independently selects one of ten upgrade variations.
 */
import type { FuturisticShipDesign } from '../../../shared/ship-designs.ts';
import { shipAppearanceConfig } from '../../../shared/ship-appearance.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { RetryWait } from '../core/retry-wait.ts';
import { drawSheetCell, SHEET_COLUMNS, sheetRowCuts, type SheetGrid } from './ship-sheet-rows.ts';

const FILES = import.meta.glob<string>(['../../../assets/images/styles/futuristic/ships/player/*.webp', '../../../assets/images/styles/futuristic/ships/xmas/*.webp'], { query: '?url', import: 'default', eager: true });

export interface ProcessedSheet extends SheetGrid {
  readonly canvas: HTMLCanvasElement;
}

function filename(design: FuturisticShipDesign): string {
  return shipAppearanceConfig.futuristic.sheets[design];
}

/** The address of a sheet of the game, or undefined for a name it does not have. */
export const shipSheetUrl = (name: string): string | undefined => Object.entries(FILES).find(([path]) => path.endsWith(`/${name}`))?.[1];

function imageUrl(name: string): string {
  const url = shipSheetUrl(name);
  if (url === undefined) throw new Error(`Missing Futuristic ship sheet: ${name}`);
  return url;
}

async function processSheet(name: string, keyThreshold: number): Promise<ProcessedSheet> {
  const image = new Image();
  image.decoding = 'async';
  image.src = imageUrl(name);
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (ctx === null) throw new Error('Canvas 2D is not available for the Futuristic ship sheet');
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = pixels.data;
  let minX = canvas.width, minY = canvas.height, maxX = -1, maxY = -1;
  const ink = new Uint32Array(canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4;
      const alpha = data[i + 3] ?? 0;
      const red = data[i] ?? 0;
      const green = data[i + 1] ?? 0;
      const blue = data[i + 2] ?? 0;
      const visible = alpha > 20 && Math.max(red, green, blue) > keyThreshold;
      if (visible) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        ink[y] = (ink[y] ?? 0) + 1;
      } else data[i + 3] = 0;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  if (maxX < minX || maxY < minY) throw new Error(`Futuristic ship sheet has no visible pixels: ${name}`);
  const gridW = maxX - minX + 1;
  const gridH = maxY - minY + 1;
  const cellW = gridW / SHEET_COLUMNS;
  const cellH = gridH / 6;
  const rowCuts = sheetRowCuts(ink, minY, maxY);
  const centers = rowCuts.slice(0, -1).map((sy, row) => Array.from({ length: SHEET_COLUMNS }, (_, column) => {
    const sx = Math.floor(minX + column * cellW);
    const sw = Math.max(1, Math.floor(cellW));
    const sh = Math.max(1, (rowCuts[row + 1] ?? sy) - sy);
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
      oy: ((top + bottom) * 0.5 - cellH * 0.5) / cellH,
    };
  }));
  return { canvas, minX, gridW, gridH, rowCuts, centers };
}

export class FuturisticShipSheets {
  readonly #loaded = new Map<string, ProcessedSheet>();
  readonly #pending = new Map<string, Promise<ProcessedSheet>>();
  readonly #ready: () => void;
  readonly #retry: RetryWait;

  /** `ready` is called when a requested sheet has loaded, so a paused game shows it too. */
  constructor(ready: () => void = () => undefined, retry: RetryWait = new RetryWait()) {
    this.#ready = ready;
    this.#retry = retry;
  }

  /** Starts loading a sheet unless it is there, on its way or waiting after a failure. Safe to call each frame. */
  request(design: FuturisticShipDesign): void {
    if (this.#loaded.has(design) || this.#pending.has(design) || !this.#retry.ready(design)) return;
    detach(this.prepare(design), 'ship.futuristicSheetRejected');
  }

  /** Loads a sheet before it is drawn. A failure is logged, and `request` asks for the sheet again. */
  async prepare(design: FuturisticShipDesign): Promise<void> {
    if (this.#loaded.has(design)) return;
    try {
      await this.load(design);
      this.#retry.succeeded(design);
      this.#ready();
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      this.#retry.failed(design);
      logger.warning('ship.futuristicSheetLoadFailed', { design, ...errorContext(error) });
    }
  }

  async load(design: FuturisticShipDesign): Promise<void> {
    await this.#sheet(design);
  }

  get(design: FuturisticShipDesign): ProcessedSheet | null {
    return this.#loaded.get(design) ?? null;
  }

  #sheet(design: FuturisticShipDesign): Promise<ProcessedSheet> {
    const key = design;
    const loaded = this.#loaded.get(key);
    if (loaded !== undefined) return Promise.resolve(loaded);
    const pending = this.#pending.get(key);
    if (pending !== undefined) return pending;
    const task = processSheet(filename(design), shipAppearanceConfig.futuristic.keyThresholds[design]).then((sheet) => {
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
  const column = Math.max(0, Math.min(SHEET_COLUMNS - 1, Math.floor(variation) - 1));
  drawSheetCell(ctx, sheet, row, column, size, xOffset, yOffset);
}
