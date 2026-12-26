import { describe, expect, it } from 'vitest';
import { VISUAL_STYLE_IDS } from '../../shared/visual-styles.ts';
import { cockpitScene, CONSOLE_GROUPS, glassOf, onSurface, type CockpitScene, type ConsoleGroup, type Spot } from '../../js/modules/ui/cockpit/cockpit-layout.ts';
import { RetroRaster } from '../../js/modules/ui/cockpit/cockpit-retro.ts';

const IN_GROUP: Readonly<Record<ConsoleGroup, number>> = { modes: 7, player: 3, account: 2, help: 3, tools: 2, sound: 2 };
const PHONES = [[667, 375], [740, 360], [844, 390], [915, 412], [932, 430]] as const;
const DESKTOPS = [[1024, 768], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]] as const;

function sceneFor(width: number, height: number, style: (typeof VISUAL_STYLE_IDS)[number]): CockpitScene {
  const scene = cockpitScene({ width, height, textScale: 1 }, style);
  if (scene === null) throw new Error(`No cockpit at ${String(width)} by ${String(height)}`);
  return scene;
}

const spotsOf = (scene: CockpitScene): Spot[] =>
  CONSOLE_GROUPS.flatMap((group) => Array.from({ length: IN_GROUP[group] }, (_, order) => scene.spot(group, order)));

describe('layout of the start screen', () => {
  it('keeps every button in the window, large enough and apart from the others', () => {
    for (const style of VISUAL_STYLE_IDS) {
      for (const [width, height] of [...PHONES, ...DESKTOPS]) {
        const spots = spotsOf(sceneFor(width, height, style));
        for (const [i, a] of spots.entries()) {
          const label = `${style} ${String(width)}x${String(height)} button ${String(i)}`;
          expect(a.size, label).toBeGreaterThanOrEqual(36);
          expect(Math.min(a.x, a.y, width - a.x, height - a.y), label).toBeGreaterThanOrEqual(a.size / 2 - 1);
          for (const b of spots.slice(i + 1)) {
            // Buttons in a slanted row may pass each other at one corner, never at a side.
            const apart = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
            expect(apart, label).toBeGreaterThanOrEqual((a.size + b.size) / 2 - 1);
          }
        }
      }
    }
  });

  it('ends the start window above the buttons', () => {
    for (const [width, height] of [...PHONES, ...DESKTOPS]) {
      const scene = sceneFor(width, height, 'modern');
      const { top, height: tall, zoom } = scene.startWindow;
      const modes = scene.spot('modes', 0);
      expect((top + tall) * zoom, `${String(width)}x${String(height)}`).toBeLessThan(modes.y - modes.size / 2);
    }
  });

  it('keeps the logo inside the glass of the front window, off the plate', () => {
    for (const style of VISUAL_STYLE_IDS) {
      for (const [width, height] of [...PHONES, ...DESKTOPS]) {
        const { logo, plate } = sceneFor(width, height, style);
        const label = `${style} ${String(width)}x${String(height)}`;
        expect(logo.top, label).toBeGreaterThan(0);
        expect(logo.height, label).toBeGreaterThan(90);
        expect(logo.top + logo.height, label).toBeLessThan(plate.top);
        expect(Math.abs(logo.left + logo.width / 2 - width / 2), label).toBeLessThan(width * 0.02);
      }
    }
  });

  it('gives way to the plain list when it is small, upright or shown with large text', () => {
    expect(cockpitScene({ width: 500, height: 320, textScale: 1 }, 'retro')).toBeNull();
    expect(cockpitScene({ width: 844, height: 280, textScale: 1 }, 'retro')).toBeNull();
    expect(cockpitScene({ width: 768, height: 1024, textScale: 1 }, 'modern')).toBeNull();
    expect(cockpitScene({ width: 1366, height: 768, textScale: 2 }, 'futuristic')).toBeNull();
  });

  it('turns nothing in Retro and enlarges its buttons by whole numbers', () => {
    const scene = sceneFor(1366, 768, 'retro');
    for (const spot of spotsOf(scene)) {
      expect(spot.turn).toBe(0);
      expect(spot.size % 20).toBe(0);
    }
    expect(sceneFor(1366, 768, 'modern').spot('help', 0).turn).toBe(15);
  });

  it('fits text into the corners of a side screen', () => {
    const corners = [[10, 20], [110, 30], [100, 90], [5, 100]] as const;
    const m = onSurface(200, 80, corners).slice('matrix3d('.length, -1).split(', ').map(Number);
    const at = (i: number): number => m[i] ?? Number.NaN;
    const through = (x: number, y: number): number[] => {
      const w = at(3) * x + at(7) * y + at(15);
      return [(at(0) * x + at(4) * y + at(12)) / w, (at(1) * x + at(5) * y + at(13)) / w];
    };
    for (const [i, [x, y]] of ([[0, 0], [200, 0], [200, 80], [0, 80]] as const).entries()) {
      const [px = 0, py = 0] = through(x, y);
      expect(px).toBeCloseTo(corners[i]?.[0] ?? 0, 1);
      expect(py).toBeCloseTo(corners[i]?.[1] ?? 0, 1);
    }
    expect(glassOf(sceneFor(1366, 768, 'modern'), 'map').length).toBeGreaterThan(3);
  });
});

describe('pixels of the Retro cockpit', () => {
  const view = { width: 336, height: 189, place: ([x, y]: readonly [number, number]) => [x / 4, y / 4] as const };

  it('paints every pixel, the same way each time', () => {
    const { data } = new RetroRaster(view, null);
    expect(data).toHaveLength(336 * 189 * 4);
    for (let i = 3; i < data.length; i += 4) if (data[i] !== 255) throw new Error(`Pixel ${String((i - 3) / 4)} is empty`);
    expect(Buffer.from(new RetroRaster(view, null).data).equals(Buffer.from(data))).toBe(true);
  });

  it('lights one side screen at a time, in its own half', () => {
    const dark = new RetroRaster(view, null).data;
    const changed = (side: 'map' | 'pilot'): { left: number; right: number } => {
      const { data } = new RetroRaster(view, side);
      const count = { left: 0, right: 0 };
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === dark[i] && data[i + 1] === dark[i + 1] && data[i + 2] === dark[i + 2]) continue;
        count[(i / 4) % view.width < view.width / 2 ? 'left' : 'right'] += 1;
      }
      return count;
    };
    const map = changed('map');
    const pilot = changed('pilot');
    expect([map.right, pilot.left]).toEqual([0, 0]);
    expect(Math.min(map.left, pilot.right)).toBeGreaterThan(500);
  });
});
