/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { drawFuturisticSheetLayer, FuturisticShipSheets, type ProcessedSheet } from '../../js/modules/render/futuristic-ship-sheets.ts';

class FakeImage {
  static instances: FakeImage[] = [];
  readonly naturalWidth = 100;
  readonly naturalHeight = 60;
  decoding: 'async' | 'sync' | 'auto' = 'auto';
  src = '';
  constructor() { FakeImage.instances.push(this); }
  async decode(): Promise<void> {}
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  FakeImage.instances = [];
});

describe('Futuristic ship sheets', () => {
  it('loads the three checked-in views for each fixed design', async () => {
    const context = {
      drawImage: vi.fn(),
      getImageData: vi.fn((_x: number, _y: number, width: number, height: number) => ({
        data: new Uint8ClampedArray(width * height * 4).fill(255),
      })),
      putImageData: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
    vi.stubGlobal('Image', FakeImage as unknown as typeof Image);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => context);
    const sheets = new FuturisticShipSheets();
    for (const design of ['white', 'black', 'blue', 'cherry'] as const) {
      await sheets.load(design);
      expect(sheets.get(design, 'top')).not.toBeNull();
      expect(sheets.get(design, 'left')).not.toBeNull();
      expect(sheets.get(design, 'right')).not.toBeNull();
    }
    expect(FakeImage.instances).toHaveLength(12);
    expect(FakeImage.instances.every((image) => image.src.length > 0)).toBe(true);
  });

  it('draws the selected row and upgrade column using the sandbox cell-centre offsets', () => {
    const canvas = document.createElement('canvas');
    const centers = Array.from({ length: 6 }, () => Array.from({ length: 10 }, () => ({ ox: 0.1, oy: -0.1 })));
    const sheet: ProcessedSheet = { canvas, minX: 10, minY: 20, gridW: 100, gridH: 60, centers };
    const context = { drawImage: vi.fn(), save: vi.fn(), restore: vi.fn() } as unknown as CanvasRenderingContext2D;
    drawFuturisticSheetLayer(context, sheet, 0, 2, 50, 0, 3);
    expect(context.drawImage).toHaveBeenCalledWith(canvas, 20, 20, 10, 10, -30, -17, 50, 50);
    expect(context.save).toHaveBeenCalledOnce();
    expect(context.restore).toHaveBeenCalledOnce();
  });
});
