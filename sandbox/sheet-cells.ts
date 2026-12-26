/**
 * What the sandbox reads from the pixels of a ship sheet: the picture without
 * its black background, the area of the ships, and the middle of each cell.
 */
import { sheetRowCuts } from '../js/modules/render/ship-sheet-rows.ts';

const COLUMNS = 10;
const ROWS = 6;

export interface SheetCells {
  readonly minX: number;
  readonly gridW: number;
  readonly gridH: number;
  readonly rowCuts: readonly number[];
  /** How far the picture in each cell sits from the middle, as a share of the cell. */
  readonly centers: readonly (readonly { readonly ox: number; readonly oy: number }[])[];
}

/** Clears the background of the pixels in place and measures what is left. */
export function readSheetCells(pixels: Uint8ClampedArray, width: number, height: number, threshold: number): SheetCells {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  const ink = new Uint32Array(height);
  const at = (index: number): number => pixels[index] ?? 0;
  for (let y = 0, i = 0; y < height; y++) {
    let filled = 0;
    for (let x = 0; x < width; x++, i += 4) {
      if (at(i + 3) <= 20 || (at(i) <= threshold && at(i + 1) <= threshold && at(i + 2) <= threshold)) {
        pixels[i + 3] = 0;
        continue;
      }
      filled++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
    ink[y] = filled;
    if (filled === 0) continue;
    if (y < minY) minY = y;
    maxY = y;
  }
  if (maxX <= minX || maxY <= minY) {
    minX = 0;
    minY = 0;
    maxX = width - 1;
    maxY = height - 1;
  }

  const gridW = maxX - minX + 1;
  const gridH = maxY - minY + 1;
  const cellH = gridH / ROWS;
  const rowCuts = sheetRowCuts(ink, minY, maxY);
  const sw = Math.max(1, Math.floor(gridW / COLUMNS));

  const centre = (row: number, column: number): { ox: number; oy: number } => {
    const sx = Math.floor(minX + (column * gridW) / COLUMNS);
    const sy = rowCuts[row] ?? 0;
    const sh = Math.max(1, (rowCuts[row + 1] ?? sy) - sy);
    let left = sw;
    let top = sh;
    let right = -1;
    let bottom = -1;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        if (at(((sy + y) * width + sx + x) * 4 + 3) <= 25) continue;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        bottom = y;
      }
    }
    if (right < 0) return { ox: 0, oy: 0 };
    return { ox: ((left + right) / 2 - sw / 2) / sw, oy: ((top + bottom) / 2 - cellH / 2) / cellH };
  };
  const centers = Array.from({ length: ROWS }, (_, row) => Array.from({ length: COLUMNS }, (__, column) => centre(row, column)));
  return { minX, gridW, gridH, rowCuts, centers };
}
