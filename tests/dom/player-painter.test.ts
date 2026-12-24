/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS } from '../../shared/ship-designs.ts';
import { shipAppearanceConfig } from '../../shared/ship-appearance.ts';
import { buildModernShipSvg } from '../../shared/modern-ship-svg.ts';
import { Exhaust } from '../../js/modules/render/exhaust.ts';
import { PlayerPainter } from '../../js/modules/render/player-painter.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { installCanvas } from '../helpers/dom-doubles.ts';
import { newWorld } from '../helpers/world.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';

/** A sprite cache that always has the sprite, recording each tint it is asked for. */
class LoadedSprites extends SpriteCache {
  readonly tints: string[] = [];

  // These outline tests cover the shaded Modern hull sprite path. Retro now
  // draws its hull directly with canvas primitives and must not request it.
  override get style() {
    return 'modern' as const;
  }

  override get(name: string, color: string): HTMLCanvasElement {
    this.tints.push(`${name}:${color}`);
    return document.createElement('canvas');
  }
}

function paint(hull: string): string[] {
  installCanvas();
  const sprites = new LoadedSprites();
  const painter = new PlayerPainter(sprites, new Exhaust(), () => ({ hull, decal: null, futuristicDesign: 'white', ...STANDARD_WEAPONS }));
  const world = newWorld();
  const ctx = document.createElement('canvas').getContext('2d');
  if (ctx === null) throw new Error('no context');
  painter.draw({ ctx, time: 0, reducedMotion: false }, world, world.player.pos, false);
  return sprites.tints;
}

describe('PlayerPainter hull outline', () => {
  it('requests a light outline behind a custom hull too dark for the arena', () => {
    const dark = paint('#030414');
    expect(dark).toContain('player-avatar:#030414');
    expect(dark).toContain('player-avatar:#eaf8f8');
  });

  it('does not request an outline for a palette hull', () => {
    const gold = paint('#dcc300');
    expect(gold).toContain('player-avatar:#dcc300');
    expect(gold).not.toContain('player-avatar:#eaf8f8');
  });
});


describe('PlayerPainter Modern hull direction', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  // The art of both hulls points up; ship space points along +x.
  it.each(['white', 'santa'] as const)('turns the nose of the %s hull along the flight direction', (futuristicDesign) => {
    vi.useFakeTimers({ now: new Date(2026, 11, 24), toFake: ['Date'] });
    vi.stubGlobal('Image', class { complete = true; naturalWidth = 120; decoding = ''; src = ''; });
    installCanvas();
    const painter = new PlayerPainter(new LoadedSprites(), new Exhaust(), () => ({ hull: '#dcc300', decal: null, futuristicDesign, ...STANDARD_WEAPONS }));
    const world = newWorld();
    const ctx = document.createElement('canvas').getContext('2d');
    if (ctx === null) throw new Error('no context');
    let angle = 0;
    const saved: number[] = [];
    const drawn: number[] = [];
    const turns: Partial<CanvasRenderingContext2D> = {
      save: () => { saved.push(angle); },
      restore: () => { angle = saved.pop() ?? 0; },
      rotate: (by) => { angle += by; },
      drawImage: (image: CanvasImageSource) => {
        if (image instanceof Image) drawn.push(angle);
      },
    };
    const tracked = new Proxy(ctx, { get: (target, key): unknown => Reflect.get(key in turns ? turns : target, key) });
    for (const facing of [0, Math.PI / 2, Math.PI, -Math.PI / 6]) {
      drawn.length = 0;
      world.player.facing = facing;
      painter.draw({ ctx: tracked, time: 0, reducedMotion: false }, world, world.player.pos, false);
      expect(drawn).toHaveLength(1);
      expect(drawn[0]).toBeCloseTo(facing + Math.PI / 2);
    }
  });
});

describe('PlayerPainter Modern SVG hull loading', () => {
  it('uses the fallback only while the cached recolourable SVG image is loading', () => {
    class ControlledImage {
      static readonly instances: ControlledImage[] = [];
      complete = false;
      naturalWidth = 0;
      decoding = '';
      src = '';

      constructor() {
        ControlledImage.instances.push(this);
      }
    }
    vi.stubGlobal('Image', ControlledImage);
    try {
      const recording = installCanvas();
      const sprites = new LoadedSprites();
      const painter = new PlayerPainter(sprites, new Exhaust(), () => ({
        hull: '#dcc300',
        decal: null,
        futuristicDesign: 'white', ...STANDARD_WEAPONS,
      }));
      const world = newWorld();
      const ctx = document.createElement('canvas').getContext('2d');
      if (ctx === null) throw new Error('no context');

      painter.draw({ ctx, time: 0, reducedMotion: false }, world, world.player.pos, false);
      expect(sprites.tints).toContain('player-avatar:#dcc300');
      expect(ControlledImage.instances).toHaveLength(1);

      const image = ControlledImage.instances[0];
      if (image === undefined) throw new Error('Modern SVG image was not created');
      image.complete = true;
      image.naturalWidth = 120;
      const drawCallsBeforeLoad = recording.calls.filter((call) => call === 'drawImage').length;

      painter.draw({ ctx, time: 0.016, reducedMotion: false }, world, world.player.pos, false);

      expect(sprites.tints.filter((tint) => tint === 'player-avatar:#dcc300')).toHaveLength(1);
      expect(recording.calls.filter((call) => call === 'drawImage').length).toBeGreaterThan(drawCallsBeforeLoad);
      expect(ControlledImage.instances).toHaveLength(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('passes every Structural Integrity rank and independent colours to the production SVG hull', () => {
    class ControlledImage {
      static readonly instances: ControlledImage[] = [];
      complete = false;
      naturalWidth = 0;
      decoding = '';
      src = '';

      constructor() {
        ControlledImage.instances.push(this);
      }
    }
    vi.stubGlobal('Image', ControlledImage);
    try {
      installCanvas();
      const sprites = new LoadedSprites();
      const hull = '#123456';
      const decal = '#abcdef';
      const painter = new PlayerPainter(sprites, new Exhaust(), () => ({
        hull,
        decal,
        futuristicDesign: 'comet', ...STANDARD_WEAPONS,
      }));
      const world = newWorld({ mode: 'endless' });
      const steps = world.config.endless.components.structuralIntegrity.steps;
      expect(steps).toBe(10);
      const ctx = document.createElement('canvas').getContext('2d');
      if (ctx === null) throw new Error('no context');

      for (let level = 1; level <= steps; level += 1) {
        world.run.components.structuralIntegrity = level;
        painter.draw({ ctx, time: level / 60, reducedMotion: false }, world, world.player.pos, false);
        const rank = Math.min(10, Math.max(1, Math.floor((10 * level) / steps)));
        const image = ControlledImage.instances.at(-1);
        expect(image, `production Modern hull image should exist at structural level ${level}`).toBeDefined();
        expect(image?.src, `production Modern hull should use rank ${rank} at structural level ${level}`)
          .toBe(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(buildModernShipSvg(hull, decal, rank))}`);
      }
      expect(ControlledImage.instances).toHaveLength(10);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});



describe('PlayerPainter Futuristic sheet recovery', () => {
  it('retries the selected sheet after a transient decode failure', async () => {
    class RetryImage {
      static readonly instances: RetryImage[] = [];
      readonly naturalWidth = 1000;
      readonly naturalHeight = 600;
      decoding = 'async';
      src = '';
      constructor() { RetryImage.instances.push(this); }
      decode(): Promise<void> {
        return RetryImage.instances.length === 1
          ? Promise.reject(new Error('temporary sheet decode failure'))
          : Promise.resolve();
      }
    }
    class FuturisticSprites extends SpriteCache {
      readonly requested: string[] = [];
      override get style() { return 'futuristic' as const; }
      override get(name: string, color: string): HTMLCanvasElement {
        this.requested.push(`${name}:${color}`);
        return document.createElement('canvas');
      }
    }

    installCanvas();
    vi.stubGlobal('Image', RetryImage);
    try {
      const sprites = new FuturisticSprites();
      const painter = new PlayerPainter(sprites, new Exhaust(), () => ({
        hull: '#dcc300',
        decal: '#ffffff',
        futuristicDesign: 'white', ...STANDARD_WEAPONS,
      }));
      const world = newWorld({ mode: 'endless' });
      const ctx = document.createElement('canvas').getContext('2d');
      if (ctx === null) throw new Error('no context');
      const frame = { ctx, time: 0, reducedMotion: false };

      painter.draw(frame, world, world.player.pos, false);
      expect(RetryImage.instances).toHaveLength(1);
      await vi.waitFor(() => {
        expect(sprites.requested).toContain('player-avatar:#dcc300');
      });

      // The first decode rejection must clear PlayerPainter's request guard.
      await vi.waitFor(() => {
        painter.draw(frame, world, world.player.pos, false);
        expect(RetryImage.instances).toHaveLength(2);
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});



describe('PlayerPainter Futuristic sheet fallback transition', () => {
  it('uses the regular Futuristic painter while the sheet is pending, then switches to sheet rows', async () => {
    let finishDecode: (() => void) | undefined;
    class PendingSheetImage {
      readonly naturalWidth = 1000;
      readonly naturalHeight = 600;
      decoding = 'async';
      src = '';
      decode(): Promise<void> {
        return new Promise((resolve) => { finishDecode = resolve; });
      }
    }
    class FuturisticSprites extends SpriteCache {
      readonly requested: string[] = [];
      override get style() { return 'futuristic' as const; }
      override get(name: string, color: string): HTMLCanvasElement {
        this.requested.push(`${name}:${color}`);
        return document.createElement('canvas');
      }
    }

    const recording = installCanvas();
    let sheetDrawCalls = 0;
    const canvasContext = new Proxy(recording.context, {
      get(target, key, receiver) {
        if (key === 'getImageData') return (_x: number, _y: number, width: number, height: number) => ({
          data: new Uint8ClampedArray(width * height * 4).fill(255),
        });
        if (key === 'putImageData') return () => undefined;
        if (key === 'drawImage') {
          const drawImage = Reflect.get(target, key, receiver) as (...args: unknown[]) => unknown;
          return (...args: unknown[]) => {
            // Processed Futuristic sheet cells use the nine-argument source-rectangle
            // overload; the temporary tinted-sprite fallback uses the five-argument form.
            if (args.length === 9) sheetDrawCalls += 1;
            return drawImage(...args);
          };
        }
        return Reflect.get(target, key, receiver) as unknown;
      },
    });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => canvasContext);
    vi.stubGlobal('Image', PendingSheetImage);
    try {
      const sprites = new FuturisticSprites();
      const painter = new PlayerPainter(sprites, new Exhaust(), () => ({
        hull: '#dcc300',
        decal: null,
        futuristicDesign: 'white', ...STANDARD_WEAPONS,
      }));
      const world = newWorld({ mode: 'endless' });
      const ctx = document.createElement('canvas').getContext('2d');
      if (ctx === null) throw new Error('no context');
      const frame = { ctx, time: 0, reducedMotion: false };

      painter.draw(frame, world, world.player.pos, false);
      expect(sprites.requested).toContain('player-avatar:#dcc300');
      expect(finishDecode).toBeDefined();
      finishDecode?.();
      await vi.waitFor(() => {
        painter.draw({ ...frame, time: 0.016 }, world, world.player.pos, false);
        expect(sheetDrawCalls).toBeGreaterThan(0);
      });

      // The first frame after decode may still use the fallback while sheet
      // processing finishes. Once a sheet-row draw is observed, take the
      // baseline and verify subsequent frames stay on the sheet-backed path.
      const fallbackRequestsAfterSheetReady = sprites.requested
        .filter((entry) => entry === 'player-avatar:#dcc300').length;
      painter.draw({ ...frame, time: 0.032 }, world, world.player.pos, false);
      expect(sheetDrawCalls).toBeGreaterThan(0);
      expect(sprites.requested.filter((entry) => entry === 'player-avatar:#dcc300'))
        .toHaveLength(fallbackRequestsAfterSheetReady);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('PlayerPainter Futuristic runtime parity', () => {
  it('renders every canonical sheet with independent hull/shield orientation and configured shield geometry', async () => {
    interface SheetDraw {
      readonly source: CanvasImageSource;
      readonly args: number[];
      readonly rotation: number;
      readonly alpha: number;
      readonly composite: GlobalCompositeOperation;
    }
    const sheetDraws: SheetDraw[] = [];
    let rotation = 0;
    const values = new Map<PropertyKey, unknown>();
    interface ContextState {
      readonly rotation: number;
      readonly alpha: number;
      readonly composite: GlobalCompositeOperation;
    }
    const stack: ContextState[] = [];
    const context = new Proxy({}, {
      get(_target, key) {
        if (key === 'getImageData') return (_x: number, _y: number, width: number, height: number) => ({
          data: new Uint8ClampedArray(width * height * 4).fill(255),
        });
        if (key === 'createRadialGradient') return () => ({ addColorStop: () => undefined });
        if (key === 'measureText') return () => ({ width: 10 });
        return (...args: unknown[]) => {
          if (key === 'save') {
            stack.push({
              rotation,
              alpha: Number(values.get('globalAlpha') ?? 1),
              composite: (values.get('globalCompositeOperation') ?? 'source-over') as GlobalCompositeOperation,
            });
          }
          if (key === 'restore') {
            const state = stack.pop();
            if (state !== undefined) {
              rotation = state.rotation;
              values.set('globalAlpha', state.alpha);
              values.set('globalCompositeOperation', state.composite);
            }
          }
          if (key === 'rotate') rotation += Number(args[0] ?? 0);
          if (key === 'drawImage' && args[0] instanceof HTMLCanvasElement && args.length === 9) {
            sheetDraws.push({
              source: args[0],
              args: args.slice(1).map(Number),
              rotation,
              alpha: Number(values.get('globalAlpha') ?? 1),
              composite: (values.get('globalCompositeOperation') ?? 'source-over') as GlobalCompositeOperation,
            });
          }
          return undefined;
        };
      },
      set(_target, key, value) {
        values.set(key, value);
        return true;
      },
    }) as unknown as CanvasRenderingContext2D;

    class SheetImage {
      static readonly instances: SheetImage[] = [];
      // The real 10 x 6 grid at 10 px per cell: the pixel loops run per design, so a full-size sheet only costs time.
      readonly naturalWidth = 100;
      readonly naturalHeight = 60;
      decoding = 'async';
      src = '';
      constructor() { SheetImage.instances.push(this); }
      decode(): Promise<void> { return Promise.resolve(); }
    }
    class FuturisticSprites extends SpriteCache {
      override get style() { return 'futuristic' as const; }
    }

    const NativeDate = Date;
    const seasonalNow = NativeDate.UTC(2026, 11, 17, 12);
    class SeasonalDate extends NativeDate {
      constructor(...args: [string | number] | []) {
        if (args.length === 0) super(seasonalNow);
        else super(args[0]);
      }
      static override now(): number { return seasonalNow; }
    }
    vi.stubGlobal('Date', SeasonalDate);
    vi.stubGlobal('Image', SheetImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => context);
    try {
      for (const design of CANONICAL_FUTURISTIC_SHIP_DESIGN_IDS) {
        sheetDraws.length = 0;
        rotation = 0;
        const world = newWorld({ mode: 'endless' });
        world.run.arsenal.blaster = true;
        world.run.arsenal.alienLaser = true;
        world.run.arsenal.energyCapacity = 100;
        world.run.arsenal.beam.status = 'firing';
        // Give each independent production track a different rank so the
        // sheet's six rows must select six distinct progression columns.
        world.run.components.structuralIntegrity = 6;
        world.run.mastery.counters.thrustSeconds = 3600; // engine rank 2/10
        world.run.mastery.counters.beamEnergy = 11000; // beam rank 4/10
        world.run.mastery.counters.blasterShots = 20000; // projectile rank 8/10
        world.run.mastery.counters.ionPulses = 225; // ion core rank 3/10
        world.run.mastery.counters.shieldSeconds = 1800; // shield rank 5/10
        world.powers.shield.status = 'active';
        if (world.player.health !== null) {
          world.player.health.shield = world.player.health.shieldMax * 0.375;
        }
        const painter = new PlayerPainter(
          new FuturisticSprites(),
          new Exhaust(),
          () => ({ hull: '#dcc300', decal: '#ffffff', futuristicDesign: design, ...STANDARD_WEAPONS }),
        );
        const ctx = document.createElement('canvas').getContext('2d');
        if (ctx === null) throw new Error('no context');
        const frame = { ctx, time: 0, reducedMotion: false };
        painter.draw(frame, world, world.player.pos, false);
        await vi.waitFor(() => {
          painter.draw(frame, world, world.player.pos, false);
          expect(sheetDraws).toHaveLength(6);
        });

        const rows = [...new Set(sheetDraws.map((draw) => draw.args[1]))].sort((a, b) => (a ?? 0) - (b ?? 0));
        expect(rows, design + ' must draw all six independent sheet rows').toEqual([0, 10, 20, 30, 40, 50]);
        const expectedColumns: Record<number, number> = {
          0: 50, // hull rank 6
          10: 40, // shield rank 5
          20: 10, // engine rank 2
          30: 70, // projectile rank 8
          40: 30, // beam rank 4
          50: 20, // ion core rank 3
        };
        for (const draw of sheetDraws) {
          const row = draw.args[1];
          expect(row, design + ' sheet draw must include a source row').toBeDefined();
          if (row === undefined) throw new Error('Futuristic sheet draw is missing its source row');
          expect(draw.args[0], `${design} row ${row} must use its independent progression column`)
            .toBe(expectedColumns[row]);
        }
        const image = SheetImage.instances.at(-1);
        expect(image?.src, design + ' must load its configured production sheet').toContain(
          shipAppearanceConfig.futuristic.sheets[design].split('/').at(-1) ?? '',
        );

        const engine = sheetDraws.find((draw) => draw.args[1] === 20);
        const hull = sheetDraws.find((draw) => draw.args[1] === 0);
        const shield = sheetDraws.find((draw) => draw.args[1] === 10);
        expect(engine, design + ' engine row must be drawn').toBeDefined();
        expect(hull, design + ' hull row must be drawn').toBeDefined();
        expect(shield, design + ' sprite shield row must be drawn').toBeDefined();
        const baseSheetRotation = engine?.rotation ?? 0;
        const expectedHullRotation = shipAppearanceConfig.futuristic.orientations[design] === 'up' ? baseSheetRotation + Math.PI : baseSheetRotation;
        const shieldSettings = shipAppearanceConfig.futuristic.shields[design];
        const expectedShieldRotation = shieldSettings.orientation === 'up' ? baseSheetRotation + Math.PI : baseSheetRotation;
        expect(hull?.rotation).toBeCloseTo(expectedHullRotation);
        expect(shield?.rotation).toBeCloseTo(expectedShieldRotation);
        expect(shield?.alpha).toBeCloseTo(0.375);
        expect(shield?.composite).toBe('source-over');
        expect(shield?.args[6]).toBeCloseTo(world.config.rules.player.size * shieldSettings.scale);
        expect(shield?.args[7]).toBeCloseTo(world.config.rules.player.size * shieldSettings.scale);

        // The hull, engine and ion core are always-present sheet rows. The
        // projectile, beam and shield rows must follow their live production
        // visibility gates independently, not merely appear in the all-on case.
        sheetDraws.length = 0;
        world.run.arsenal.blaster = false;
        world.run.arsenal.alienLaser = false;
        world.run.arsenal.energyCapacity = 0;
        world.powers.shield.status = 'ready';
        painter.draw(frame, world, world.player.pos, false);
        const drawnRows = () => [...new Set(sheetDraws.map((draw) => draw.args[1]))]
          .sort((a, b) => (a ?? 0) - (b ?? 0));
        expect(drawnRows(), design + ' must retain only always-visible rows when weapons and shield are unavailable')
          .toEqual([0, 20, 50]);

        sheetDraws.length = 0;
        world.run.arsenal.blaster = true;
        painter.draw(frame, world, world.player.pos, false);
        expect(drawnRows(), design + ' projectile row must appear when the blaster is available')
          .toEqual([0, 20, 30, 50]);

        sheetDraws.length = 0;
        world.run.arsenal.blaster = false;
        world.run.arsenal.alienLaser = true;
        world.run.arsenal.energyCapacity = 100;
        painter.draw(frame, world, world.player.pos, false);
        expect(drawnRows(), design + ' beam row must appear when the Endless Alien Laser and energy cell are available')
          .toEqual([0, 20, 40, 50]);

        sheetDraws.length = 0;
        world.run.arsenal.alienLaser = false;
        world.run.arsenal.energyCapacity = 0;
        world.powers.shield.status = 'active';
        painter.draw(frame, world, world.player.pos, false);
        expect(drawnRows(), design + ' shield row must appear when the shield is active')
          .toEqual(shipAppearanceConfig.futuristic.shields[design].source === 'sprite'
            ? [0, 10, 20, 50]
            : [0, 20, 50]);
      }
    } finally {
      vi.unstubAllGlobals();
    }
  }, 15_000);

  it('uses the production CSS shield fallback when a Futuristic preset is configured for CSS', async () => {
    const calls: string[] = [];
    const context = new Proxy({}, {
      get(_target, key) {
        if (key === 'getImageData') return (_x: number, _y: number, width: number, height: number) => ({
          data: new Uint8ClampedArray(width * height * 4).fill(255),
        });
        if (key === 'createRadialGradient') return () => ({ addColorStop: () => undefined });
        return () => { calls.push(String(key)); };
      },
      set() { return true; },
    }) as unknown as CanvasRenderingContext2D;
    class SheetImage {
      readonly naturalWidth = 1000;
      readonly naturalHeight = 600;
      decoding = 'async';
      src = '';
      decode(): Promise<void> { return Promise.resolve(); }
    }
    class FuturisticSprites extends SpriteCache {
      override get style() { return 'futuristic' as const; }
    }
    const settings = shipAppearanceConfig.futuristic.shields.comet;
    const originalSource = settings.source;
    vi.stubGlobal('Image', SheetImage);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => context);
    try {
      settings.source = 'css';
      const world = newWorld();
      world.powers.shield.status = 'active';
      const painter = new PlayerPainter(
        new FuturisticSprites(),
        new Exhaust(),
        () => ({ hull: '#dcc300', decal: null, futuristicDesign: 'comet', ...STANDARD_WEAPONS }),
      );
      const ctx = document.createElement('canvas').getContext('2d');
      if (ctx === null) throw new Error('no context');
      const frame = { ctx, time: 0, reducedMotion: false };
      painter.draw(frame, world, world.player.pos, false);
      await vi.waitFor(() => {
        painter.draw(frame, world, world.player.pos, false);
        expect(calls).toContain('arc');
      });
      expect(calls).toContain('stroke');
    } finally {
      settings.source = originalSource;
      vi.unstubAllGlobals();
    }
  });
});
