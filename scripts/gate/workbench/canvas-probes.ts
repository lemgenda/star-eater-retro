/**
 * Records what the workbench draws: one failed picture on purpose, the day of the Santa
 * ship, and every ship layer with its turn, size and place.
 */

export const canvasProbes = (): void => {
  const target = window as unknown as {
    __sandboxCometLoadAttempts?: number;
    __sandboxCometFirstLoadFailed?: boolean;
    __sandboxFrameCount?: number;
    __sandboxSheetDrawCount?: number;
  };
  // Force one transient bundled-sheet failure, then let the native browser
  // loader handle the retry. This exercises the actual sandbox Image path.
  const imageSrc = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  if (imageSrc?.get === undefined || imageSrc.set === undefined) throw new Error('HTMLImageElement.src descriptor is unavailable.');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    configurable: true,
    enumerable: imageSrc.enumerable ?? false,
    get() { return imageSrc.get?.call(this) as string; },
    set(value: string) {
      const url = value;
      if (url.endsWith('/player/comet_topdown.webp')) {
        target.__sandboxCometLoadAttempts = (target.__sandboxCometLoadAttempts ?? 0) + 1;
        if (target.__sandboxCometLoadAttempts === 1) {
          target.__sandboxCometFirstLoadFailed = true;
          const imageElement = this as HTMLImageElement;
          window.setTimeout(() => imageElement.dispatchEvent(new Event('error')), 0);
          return;
        }
      }
      imageSrc.set?.call(this, url);
    },
  });

  const requestFrame = window.requestAnimationFrame.bind(window);
  let frameCount = 0;
  window.requestAnimationFrame = (callback) => requestFrame((time) => {
    frameCount += 1;
    target.__sandboxFrameCount = frameCount;
    callback(time);
  });

  // Keep the seasonal-hull browser assertion deterministic outside December/January.
  const NativeDate = Date;
  const seasonalNow = NativeDate.UTC(2026, 11, 17, 12);
  class SeasonalDate extends NativeDate {
    constructor(...args: [string | number] | []) {
      if (args.length === 0) super(seasonalNow);
      else super(args[0]);
    }
    static override now(): number { return seasonalNow; }
  }
  Object.defineProperty(globalThis, 'Date', { value: SeasonalDate });

  const proto = CanvasRenderingContext2D.prototype;
  const stacks = new WeakMap<CanvasRenderingContext2D, number[]>();
  const turns = new WeakMap<CanvasRenderingContext2D, number>();
  const sourceIds = new WeakMap<HTMLCanvasElement | ImageBitmap, number>();
  let nextSourceId = 1;
  const method = (name: string): ((...args: unknown[]) => void) => Object.getOwnPropertyDescriptor(proto, name)?.value as (...args: unknown[]) => void;
  const save = method('save');
  const restore = method('restore');
  const rotate = method('rotate');
  const drawImage = method('drawImage');
  const arc = method('arc');
  const stroke = method('stroke');
  const arcRadii = new WeakMap<CanvasRenderingContext2D, number>();
  const shieldTarget = window as unknown as {
    __sandboxShieldStrokes?: { radius: number; width: number; alpha: number; color: string; shadowBlur: number }[];
  };
  proto.arc = function (x: number, y: number, radius: number, ...args: unknown[]) {
    arcRadii.set(this, radius);
    Reflect.apply(arc, this, [x, y, radius, ...args]);
  };
  proto.stroke = function (...args: unknown[]) {
    const radius = arcRadii.get(this);
    if (radius !== undefined) {
      const strokes = shieldTarget.__sandboxShieldStrokes ?? [];
      strokes.push({
        radius,
        width: this.lineWidth,
        alpha: this.globalAlpha,
        color: typeof this.strokeStyle === 'string' ? this.strokeStyle : 'non-solid',
        shadowBlur: this.shadowBlur,
      });
      if (strokes.length > 200) strokes.splice(0, strokes.length - 200);
      shieldTarget.__sandboxShieldStrokes = strokes;
    }
    Reflect.apply(stroke, this, args);
  };
  proto.save = function () {
    const stack = stacks.get(this) ?? [];
    stack.push(turns.get(this) ?? 0);
    stacks.set(this, stack);
    Reflect.apply(save, this, []);
  };
  proto.restore = function () {
    const stack = stacks.get(this) ?? [];
    turns.set(this, stack.pop() ?? 0);
    Reflect.apply(restore, this, []);
  };
  proto.rotate = function (angle: number) {
    turns.set(this, (turns.get(this) ?? 0) + 1);      Reflect.apply(rotate, this, [angle]);    };
  proto.drawImage = function (image: CanvasImageSource, ...args: number[]) {
    // The sandbox gets its ship sheets as bitmaps from a worker.
    if (image instanceof HTMLCanvasElement || image instanceof ImageBitmap) {
      const target = window as unknown as { __shipDrawRotations?: number[]; __shipDrawAlphas?: number[]; __shipDrawSources?: number[]; __shipDrawSourceY?: number[]; __shipDrawSourceX?: number[]; __shipDrawDestinationX?: number[]; __shipDrawDestinationY?: number[]; __shipDrawDestinationW?: number[]; __shipDrawDestinationH?: number[]; __shipDrawCompositeOperations?: GlobalCompositeOperation[] };
      const sandboxTarget = window as unknown as { __sandboxSheetDrawCount?: number };
      if (args.length >= 8) sandboxTarget.__sandboxSheetDrawCount = (sandboxTarget.__sandboxSheetDrawCount ?? 0) + 1;
      const rotations = target.__shipDrawRotations ?? [];
      rotations.push(turns.get(this) ?? 0);
      if (rotations.length > 1200) rotations.splice(0, rotations.length - 1200);
      target.__shipDrawRotations = rotations;
      const alphas = target.__shipDrawAlphas ?? [];
      alphas.push(this.globalAlpha);
      if (alphas.length > 1200) alphas.splice(0, alphas.length - 1200);
      target.__shipDrawAlphas = alphas;
      const sources = target.__shipDrawSources ?? [];
      let sourceId = sourceIds.get(image);
      if (sourceId === undefined) {
        sourceId = nextSourceId++;
        sourceIds.set(image, sourceId);
      }
      sources.push(sourceId);
      if (sources.length > 1200) sources.splice(0, sources.length - 1200);
      target.__shipDrawSources = sources;        const sourceY = target.__shipDrawSourceY ?? [];
      sourceY.push(args.length >= 8 ? (args[1] ?? 0) : 0);
      if (sourceY.length > 1200) sourceY.splice(0, sourceY.length - 1200);
      target.__shipDrawSourceY = sourceY;
      const sourceX = target.__shipDrawSourceX ?? [];
      sourceX.push(args.length >= 8 ? (args[0] ?? 0) : 0);
      if (sourceX.length > 1200) sourceX.splice(0, sourceX.length - 1200);
      target.__shipDrawSourceX = sourceX;
      const destinationX = target.__shipDrawDestinationX ?? [];
      destinationX.push(args.length >= 8 ? (args[4] ?? 0) : 0);
      if (destinationX.length > 1200) destinationX.splice(0, destinationX.length - 1200);
      target.__shipDrawDestinationX = destinationX;
      const destinationY = target.__shipDrawDestinationY ?? [];
      destinationY.push(args.length >= 8 ? (args[5] ?? 0) : 0);
      if (destinationY.length > 1200) destinationY.splice(0, destinationY.length - 1200);
      target.__shipDrawDestinationY = destinationY;
      const destinationW = target.__shipDrawDestinationW ?? [];
      destinationW.push(args.length >= 8 ? (args[6] ?? 0) : 0);
      if (destinationW.length > 1200) destinationW.splice(0, destinationW.length - 1200);
      target.__shipDrawDestinationW = destinationW;
      const destinationH = target.__shipDrawDestinationH ?? [];
      destinationH.push(args.length >= 8 ? (args[7] ?? 0) : 0);
      if (destinationH.length > 1200) destinationH.splice(0, destinationH.length - 1200);
      target.__shipDrawDestinationH = destinationH;
      const composites = target.__shipDrawCompositeOperations ?? [];
      composites.push(this.globalCompositeOperation);
      if (composites.length > 1200) composites.splice(0, composites.length - 1200);
      target.__shipDrawCompositeOperations = composites;
    }
    Reflect.apply(drawImage, this, [image, ...args]);
  };
};
