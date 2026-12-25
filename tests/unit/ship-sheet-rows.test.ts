import { describe, expect, it } from 'vitest';
import { drawSheetCell, sheetRowCuts } from '../../js/modules/render/ship-sheet-rows.ts';

/** Lines 0 to 599, drawn but for the given gaps [from, to). */
const lines = (...gaps: readonly (readonly [number, number])[]): number[] =>
  Array.from({ length: 600 }, (_, y) => (gaps.some(([from, to]) => y >= from && y < to) ? 0 : 5));

describe('the rows of a ship sheet', () => {
  it('cuts in the middle of the gap, not at even steps', () => {
    const ink = lines([88, 96], [196, 204], [305, 311], [398, 402], [500, 506]);
    expect(sheetRowCuts(ink, 0, 599)).toEqual([0, 92, 200, 308, 400, 503, 600]);
  });

  it('takes the widest gap, so a loose speck stays with its own row', () => {
    const ink = lines([86, 94], [95, 97], [198, 202], [298, 302], [398, 402], [498, 502]);
    expect(sheetRowCuts(ink, 0, 599)[1]).toBe(90);
  });

  it('cuts at even steps where the rows touch, from the first drawn line on', () => {
    expect(sheetRowCuts(lines(), 0, 599)).toEqual([0, 100, 200, 300, 400, 500, 600]);
    expect(sheetRowCuts(lines([0, 60]), 60, 599)).toEqual([60, 150, 240, 330, 420, 510, 600]);
  });

  it('refuses a row that the sheet does not have', () => {
    const sheet = { canvas: {} as HTMLCanvasElement, minX: 0, gridW: 10, gridH: 6, rowCuts: [0, 1], centers: [] };
    expect(() => { drawSheetCell({} as CanvasRenderingContext2D, sheet, 1, 0, 10); }).toThrow('no row 1');
  });
});
