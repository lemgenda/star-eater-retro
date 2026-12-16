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
  decode(): Promise<void> { return Promise.resolve(); }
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
    vi.stubGlobal('Image', FakeImage);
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
    const drawImage = vi.fn();
    const save = vi.fn();
    const restore = vi.fn();
    const context = { drawImage, save, restore } as unknown as CanvasRenderingContext2D;
    drawFuturisticSheetLayer(context, sheet, 0, 2, 50, 0, 3);
    expect(drawImage).toHaveBeenCalledWith(canvas, 20, 20, 10, 10, -30, -17, 50, 50);
    expect(save).toHaveBeenCalledOnce();
    expect(restore).toHaveBeenCalledOnce();
  });
});
