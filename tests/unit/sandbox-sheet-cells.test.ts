import { describe, expect, it } from 'vitest';
import { readSheetCells } from '../../sandbox/sheet-cells.ts';
import { SheetReader, type SheetAnswer, type SheetQuestion } from '../../sandbox/sheet-reader.ts';

const W = 200;
const H = 120;

/** A black sheet of 10 by 6 cells of 20 by 20 pixels, with a lit box in each. */
function sheet(box: (column: number, row: number) => [x: number, y: number, size: number]): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(W * H * 4);
  for (let i = 3; i < pixels.length; i += 4) pixels[i] = 255;
  for (let row = 0; row < 6; row++) {
    for (let column = 0; column < 10; column++) {
      const [bx, by, size] = box(column, row);
      for (let y = by; y < by + size; y++) for (let x = bx; x < bx + size; x++) pixels[((row * 20 + y) * W + column * 20 + x) * 4] = 200;
    }
  }
  return pixels;
}

describe('reading a ship sheet in the sandbox', () => {
  it('clears the background and leaves the ship', () => {
    const pixels = sheet(() => [0, 0, 20]);
    pixels[0] = 24;
    readSheetCells(pixels, W, H, 24);
    expect(pixels[3]).toBe(0);
    expect(pixels[7]).toBe(255);
  });

  it('finds the area of the ships and how far each sits from the middle of its cell', () => {
    const cells = readSheetCells(sheet((column, row) => (column === 3 && row === 2 ? [10, 0, 10] : [0, 0, 20])), W, H, 24);
    expect(cells).toMatchObject({ minX: 0, gridW: W, gridH: H });
    expect(cells.rowCuts).toHaveLength(7);
    expect(cells.centers[2]?.[3]?.ox).toBeCloseTo(0.225);
    expect(cells.centers[2]?.[3]?.oy).toBeLessThan(-0.2);
    expect(cells.centers[0]?.[0]?.ox).toBeCloseTo(-0.025);
  });

  it('takes the whole picture when nothing is lit', () => {
    const cells = readSheetCells(new Uint8ClampedArray(W * H * 4), W, H, 24);
    expect(cells).toMatchObject({ minX: 0, gridW: W, gridH: H });
    expect(cells.centers.flat().every(({ ox, oy }) => ox === 0 && oy === 0)).toBe(true);
  });
});

describe('the sheet worker of the sandbox', () => {
  function reader(): { sent: SheetQuestion[]; answer: (data: SheetAnswer) => void; fail: () => void; reader: SheetReader } {
    const sent: SheetQuestion[] = [];
    const worker = new EventTarget();
    const made = new SheetReader(Object.assign(worker, { postMessage: (question: SheetQuestion) => sent.push(question) }) as never);
    return {
      sent,
      answer: (data) => worker.dispatchEvent(new MessageEvent('message', { data })),
      fail: () => worker.dispatchEvent(Object.assign(new Event('error'), { message: 'boom' })),
      reader: made,
    };
  }

  it('gives each picture its own answer, in any order', async () => {
    const r = reader();
    const first = r.reader.read('sheet.webp', 10);
    const second = r.reader.read('sheet.webp', 20);
    expect(r.sent.map((q) => q.threshold)).toEqual([10, 20]);
    const sheetOf = (minX: number) => ({ minX }) as never;
    r.answer({ id: 2, sheet: sheetOf(2) });
    r.answer({ id: 1, sheet: sheetOf(1) });
    expect((await first).minX).toBe(1);
    expect((await second).minX).toBe(2);
  });

  it('reports a picture it cannot read and a worker that fails', async () => {
    const r = reader();
    const bad = expect(r.reader.read('sheet.webp', 10)).rejects.toThrow('No canvas');
    const lost = expect(r.reader.read('sheet.webp', 10)).rejects.toThrow('boom');
    r.answer({ id: 1, error: 'No canvas for the picture.' });
    r.fail();
    await Promise.all([bad, lost]);
  });
});
