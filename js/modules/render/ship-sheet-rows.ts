/**
 * The rows of a Futuristic ship sheet. The six rows are not evenly spaced in
 * the pictures, so each is cut at the empty gap next to its even place; an
 * even cut takes a strip of the neighbouring row along.
 */
const ROWS = 6;
export const SHEET_COLUMNS = 10;
/** How far from its even place a gap is looked for, in row heights. */
const SEARCH = 0.15;

export interface SheetGrid {
  readonly minX: number;
  readonly gridW: number;
  readonly gridH: number;
  /** The top of each row, then the end of the last. */
  readonly rowCuts: readonly number[];
  /** Per row and column, how far the drawn part lies from the middle of an even cell, in cells. */
  readonly centers: readonly (readonly { readonly ox: number; readonly oy: number }[])[];
}

/** The widest run of empty lines in [from, to), or null. */
function widestGap(ink: ArrayLike<number>, from: number, to: number): { start: number; end: number } | null {
  let best: { start: number; end: number } | null = null;
  let start = from;
  for (let y = from; y <= to; y++) {
    if (y < to && ink[y] === 0) continue;
    if (y > start && (best === null || y - start > best.end - best.start)) best = { start, end: y };
    start = y + 1;
  }
  return best;
}

/** Where to cut a sheet whose drawing spans the lines `minY` to `maxY`; `ink` counts the drawn pixels of each line. */
export function sheetRowCuts(ink: ArrayLike<number>, minY: number, maxY: number): number[] {
  const height = (maxY - minY + 1) / ROWS;
  const reach = Math.floor(height * SEARCH);
  const cuts = [minY];
  for (let row = 1; row < ROWS; row++) {
    const even = Math.round(minY + row * height);
    const gap = widestGap(ink, even - reach, even + reach);
    cuts.push(gap === null ? even : Math.floor((gap.start + gap.end) / 2));
  }
  cuts.push(maxY + 1);
  return cuts;
}

/** Draw one part, `size` being an even cell, with the middle of the drawn part at the offset. */
export function drawSheetCell(
  ctx: CanvasRenderingContext2D,
  sheet: SheetGrid & { readonly canvas: HTMLCanvasElement },
  row: number,
  column: number,
  size: number,
  xOffset = 0,
  yOffset = 0,
): void {
  const top = sheet.rowCuts[row];
  const end = sheet.rowCuts[row + 1];
  if (top === undefined || end === undefined) throw new Error(`The ship sheet has no row ${String(row)}`);
  const cellW = sheet.gridW / SHEET_COLUMNS;
  const height = size * (end - top) / (sheet.gridH / ROWS);
  const center = sheet.centers[row]?.[column] ?? { ox: 0, oy: 0 };
  ctx.drawImage(sheet.canvas, sheet.minX + column * cellW, top, cellW, end - top, -size / 2 - center.ox * size + xOffset, -size / 2 - center.oy * size + yOffset, size, height);
}
