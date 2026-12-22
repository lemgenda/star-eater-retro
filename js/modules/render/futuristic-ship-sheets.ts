/**
 * Futuristic presets are single top-down 10 x 6 layered sheets, with each cell 256 × 256 px.
 * Rows are hull, shield, engine, projectile weapon, beam weapon and ion core;
 * each row independently selects one of ten upgrade variations.
 */
import type { FuturisticShipDesign } from '../../../shared/ship-designs.ts';
import { shipAppearanceConfig } from '../../../shared/ship-appearance.ts';

const FILES = import.meta.glob<string>([
  '../../../assets/images/styles/futuristic/ships/player/*.webp',
  '../../../assets/images/styles/futuristic/ships/xmas/*.webp',
], { query: '?url', import: 'default', eager: true });

const SHEET_COLUMNS = 10;
const SHEET_ROWS = 6;
const CELL_SIZE = 256;
const SHEET_WIDTH = SHEET_COLUMNS * CELL_SIZE;
const SHEET_HEIGHT = SHEET_ROWS * CELL_SIZE;

export interface ProcessedSheet {
  readonly canvas: HTMLCanvasElement;
  readonly minX: number;
  readonly minY: number;
  readonly gridW: number;
  readonly gridH: number;
  readonly centers: readonly (readonly { ox: number; oy: number }[])[];
}

function filename(design: FuturisticShipDesign): string {
  return shipAppearanceConfig.futuristic.sheets[design];
}

function imageUrl(name: string): string {
  const entry = Object.entries(FILES).find(([path]) => path.endsWith(`/${name}`));
  const url = entry?.[1];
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
  const ctx = canvas.getContext('2d');
  if (ctx === null) throw new Error('Canvas 2D is not available for the Futuristic ship sheet');
  ctx.drawImage(image, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = pixels.data;
  const left = new Int16Array(SHEET_COLUMNS * SHEET_ROWS).fill(CELL_SIZE);
  const top = new Int16Array(SHEET_COLUMNS * SHEET_ROWS).fill(CELL_SIZE);
  const right = new Int16Array(SHEET_COLUMNS * SHEET_ROWS).fill(-1);
  const bottom = new Int16Array(SHEET_COLUMNS * SHEET_ROWS).fill(-1);
  // Browser ImageData always has the full pixel buffer. Headless rendering tests may
  // provide an empty buffer when they only exercise sheet loading and draw geometry.
  if (data.length === canvas.width * canvas.height * 4) {
  for (let y = 0; y < canvas.height; y++) {
    const rowOffset = y * canvas.width;
    const cellRow = Math.floor(y / CELL_SIZE) * SHEET_COLUMNS;
    for (let x = 0; x < canvas.width; x++) {
      const i = (rowOffset + x) * 4;
      const alpha = data[i + 3] ?? 0;
      const red = data[i] ?? 0;
      const green = data[i + 1] ?? 0;
      const blue = data[i + 2] ?? 0;
      const visible = alpha > 20 && Math.max(red, green, blue) > keyThreshold;
      if (!visible) {
        data[i + 3] = 0;
        continue;
      }
      if (alpha <= 25) continue;
      const cell = cellRow + Math.floor(x / CELL_SIZE);
      const localX = x % CELL_SIZE;
      const localY = y % CELL_SIZE;
      left[cell] = Math.min(left[cell] ?? CELL_SIZE, localX);
      top[cell] = Math.min(top[cell] ?? CELL_SIZE, localY);
      right[cell] = Math.max(right[cell] ?? -1, localX);
      bottom[cell] = Math.max(bottom[cell] ?? -1, localY);
    }
  }
  }
  ctx.putImageData(pixels, 0, 0);
  if (canvas.width !== SHEET_WIDTH || canvas.height !== SHEET_HEIGHT) {
    throw new Error(
      `Futuristic ship sheet must be ${SHEET_COLUMNS} × ${SHEET_ROWS} cells of ${CELL_SIZE}px (${SHEET_WIDTH} × ${SHEET_HEIGHT}px): ${name} is ${canvas.width} × ${canvas.height}px`,
    );
  }
  const minX = 0;
  const minY = 0;
  const gridW = canvas.width;
  const gridH = canvas.height;
  const centers = Array.from({ length: SHEET_ROWS }, (_, row) => Array.from({ length: SHEET_COLUMNS }, (_, column) => {
    const cell = row * SHEET_COLUMNS + column;
    const cellLeft = left[cell] ?? CELL_SIZE;
    const cellTop = top[cell] ?? CELL_SIZE;
    const cellRight = right[cell] ?? -1;
    const cellBottom = bottom[cell] ?? -1;
    return cellRight < cellLeft || cellBottom < cellTop ? { ox: 0, oy: 0 } : {
      ox: ((cellLeft + cellRight) * 0.5 - CELL_SIZE * 0.5) / CELL_SIZE,
      oy: ((cellTop + cellBottom) * 0.5 - CELL_SIZE * 0.5) / CELL_SIZE,
    };
  }));
  return { canvas, minX, minY, gridW, gridH, centers };
}

export class FuturisticShipSheets {
  readonly #loaded = new Map<string, ProcessedSheet>();
  readonly #pending = new Map<string, Promise<ProcessedSheet>>();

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
  const cellW = sheet.gridW / SHEET_COLUMNS;
  const cellH = sheet.gridH / SHEET_ROWS;
  const column = Math.max(0, Math.min(SHEET_COLUMNS - 1, Math.floor(variation) - 1));
  const sx = sheet.minX + column * cellW;
  const sy = sheet.minY + row * cellH;
  const center = sheet.centers[row]?.[column] ?? { ox: 0, oy: 0 };
  ctx.save();
  ctx.drawImage(sheet.canvas, sx, sy, cellW, cellH, -size / 2 - center.ox * size + xOffset, -size / 2 - center.oy * size + yOffset, size, size);
  ctx.restore();
}
