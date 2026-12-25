/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FUTURISTIC_SHIP_DESIGN_IDS } from '../../shared/ship-designs.ts';
import { shipAppearanceConfig } from '../../shared/ship-appearance.ts';
import { FUTURISTIC_SHEET_LAYER_ORDER } from '../../shared/ship-presentation.ts';
import { RetryWait } from '../../js/modules/core/retry-wait.ts';
import { drawFuturisticSheetLayer, FuturisticShipSheets, type ProcessedSheet } from '../../js/modules/render/futuristic-ship-sheets.ts';

class FakeImage {
  static instances: FakeImage[] = [];
  readonly naturalWidth = 100;
  readonly naturalHeight = 60;
  decoding: 'async' | 'sync' | 'auto' = 'auto';
  src = '';
  constructor() { FakeImage.instances.push(this); }
  static decodeResult: () => Promise<void> = () => Promise.resolve();
  decode(): Promise<void> { return FakeImage.decodeResult(); }
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  FakeImage.instances = [];
  FakeImage.decodeResult = () => Promise.resolve();
});

describe('Futuristic ship sheets', () => {
  it('loads one checked-in top-down sheet for each preset', async () => {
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
    for (const design of FUTURISTIC_SHIP_DESIGN_IDS) {
      await sheets.load(design);
      expect(sheets.get(design), `${design} should resolve to a processed sheet`).not.toBeNull();
    }
    expect(FakeImage.instances).toHaveLength(FUTURISTIC_SHIP_DESIGN_IDS.length);
    const expectedFiles = FUTURISTIC_SHIP_DESIGN_IDS.map((design) => shipAppearanceConfig.futuristic.sheets[design]);
    expect(expectedFiles.every((name) => name.endsWith('.webp'))).toBe(true);
    expect(FakeImage.instances.every((image, index) => image.src.includes(`/assets/images/styles/futuristic/ships/${expectedFiles[index] ?? ''}`))).toBe(true);
    const loadedByDesign = Object.fromEntries(FUTURISTIC_SHIP_DESIGN_IDS.map((design, index) => [design, FakeImage.instances[index]?.src]));
    expect(loadedByDesign['white']).toBe(loadedByDesign['hunter']);
    expect(loadedByDesign['black']).toBe(loadedByDesign['shadow']);
    expect(loadedByDesign['blue']).toBe(loadedByDesign['comet']);
    expect(loadedByDesign['cherry']).toBe(loadedByDesign['striker']);
  });

  it('deduplicates concurrent requests, caches the processed sheet, and reuses it', async () => {
    let finishDecode: (() => void) | undefined;
    FakeImage.decodeResult = () => new Promise<void>((resolve) => { finishDecode = resolve; });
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

    const first = sheets.load('white');
    const second = sheets.load('white');
    expect(FakeImage.instances).toHaveLength(1);
    expect(sheets.get('white')).toBeNull();

    finishDecode?.();
    await Promise.all([first, second]);
    expect(sheets.get('white')).not.toBeNull();

    await sheets.load('white');
    expect(FakeImage.instances).toHaveLength(1);
  });

  it('clears a failed in-flight request so a later load can retry', async () => {
    let attempts = 0;
    FakeImage.decodeResult = () => {
      attempts += 1;
      return attempts === 1 ? Promise.reject(new Error('temporary decode failure')) : Promise.resolve();
    };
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

    await expect(sheets.load('white')).rejects.toThrow('temporary decode failure');
    expect(sheets.get('white')).toBeNull();

    await expect(sheets.load('white')).resolves.toBeUndefined();
    expect(sheets.get('white')).not.toBeNull();
    expect(FakeImage.instances).toHaveLength(2);
  });

  it('waits longer after each failure, keeps the other designs free, and recovers', async () => {
    let time = 0;
    let broken = true;
    FakeImage.decodeResult = () => broken ? Promise.reject(new Error('no connection')) : Promise.resolve();
    const context = {
      drawImage: vi.fn(),
      getImageData: vi.fn((_x: number, _y: number, width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4).fill(255) })),
      putImageData: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
    vi.stubGlobal('Image', FakeImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => context);
    const ready = vi.fn();
    const sheets = new FuturisticShipSheets(ready, new RetryWait(() => time));
    /** Ten minutes of frames at 10 a second. */
    for (let frame = 0; frame < 6000; frame++) {
      time += 100;
      sheets.request('comet');
      if (frame < 200 || frame % 50 === 0) await new Promise((resolve) => { setTimeout(resolve, 0); });
    }
    const asked = FakeImage.instances.length;
    expect(asked).toBeGreaterThan(20);
    expect(asked).toBeLessThan(30);
    broken = false;
    // A change of design does not wait for the broken one.
    sheets.request('hunter');
    await vi.waitFor(() => { expect(sheets.get('hunter')).not.toBeNull(); });
    expect(sheets.get('comet')).toBeNull();
    expect(ready).toHaveBeenCalledTimes(1);
    time += 30_000;
    sheets.request('comet');
    await vi.waitFor(() => { expect(sheets.get('comet')).not.toBeNull(); });
    expect(ready).toHaveBeenCalledTimes(2);
  });

  it('configures the Shadow shield orientation independently of hull orientation', () => {
    expect(shipAppearanceConfig.futuristic.orientations.shadow).toBe('down');
    expect(shipAppearanceConfig.futuristic.shields.shadow.orientation).toBe('up');
    expect(shipAppearanceConfig.futuristic.shields.black.orientation).toBe('up');
    for (const design of ['comet', 'hunter', 'striker', 'thunder', 'white', 'blue', 'cherry'] as const) {
      expect(shipAppearanceConfig.futuristic.shields[design].orientation).toBe('down');
    }
  });

  it('prepares a sheet once, and a failure is logged and leaves the ship to a later request', async () => {
    let time = 0;
    FakeImage.decodeResult = () => Promise.reject(new Error('no connection'));
    vi.stubGlobal('Image', FakeImage);
    const sheets = new FuturisticShipSheets(() => undefined, new RetryWait(() => time));
    await sheets.prepare('comet');
    expect(sheets.get('comet')).toBeNull();
    sheets.request('comet');
    expect(FakeImage.instances).toHaveLength(1);
    time = 250;
    FakeImage.decodeResult = () => Promise.resolve();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({
      drawImage: vi.fn(),
      putImageData: vi.fn(),
      getImageData: (_x: number, _y: number, width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4).fill(255) }),
    }) as unknown as CanvasRenderingContext2D);
    sheets.request('comet');
    await vi.waitFor(() => { expect(sheets.get('comet')).not.toBeNull(); });
    await sheets.prepare('comet');
    expect(FakeImage.instances).toHaveLength(2);
  });

  it('draws each independently progressed component from its own row and upgrade column', () => {
    const canvas = document.createElement('canvas');
    const sheet: ProcessedSheet = {
      canvas,
      minX: 10,
      gridW: 100,
      gridH: 60,
      rowCuts: [20, 30, 40, 50, 60, 70, 80],
      centers: Array.from({ length: 6 }, () => Array.from({ length: 10 }, () => ({ ox: 0, oy: 0 }))),
    };
    const sourceRects: number[][] = [];
    const drawImage = vi.fn((...args: [CanvasImageSource, number, number, number, number, number, number, number, number]) => {
      sourceRects.push([args[1], args[2], args[3], args[4]]);
    });
    const context = { drawImage } as unknown as CanvasRenderingContext2D;
    const variations = {
      engine: 10,
      beamWeapon: 8,
      hull: 4,
      projectileWeapon: 6,
      ionCore: 3,
      shield: 7,
    } as const;
    for (const component of FUTURISTIC_SHEET_LAYER_ORDER) {
      drawFuturisticSheetLayer(context, sheet, component.row, variations[component.id], 50);
    }
    expect(sourceRects).toEqual([
      [70, 30, 10, 10],
      [100, 40, 10, 10],
      [80, 60, 10, 10],
      [40, 20, 10, 10],
      [60, 50, 10, 10],
      [30, 70, 10, 10],
    ]);
  });

  it('draws the selected row and upgrade column using the sandbox cell-centre offsets', () => {
    const canvas = document.createElement('canvas');
    const centers = Array.from({ length: 6 }, () => Array.from({ length: 10 }, () => ({ ox: 0.1, oy: -0.1 })));
    const sheet: ProcessedSheet = { canvas, minX: 10, gridW: 100, gridH: 60, rowCuts: [20, 28, 40, 50, 60, 70, 80], centers };
    const drawImage = vi.fn();
    const context = { drawImage } as unknown as CanvasRenderingContext2D;
    drawFuturisticSheetLayer(context, sheet, 0, 2, 50, 0, 3);
    expect(drawImage).toHaveBeenCalledWith(canvas, 20, 20, 10, 8, -30, -17, 50, 40);
  });
});
