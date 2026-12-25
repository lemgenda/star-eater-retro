/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShipLook } from '../../js/modules/accounts/ship-look.ts';
import { ModernShipPictures, modernShipSvg, shipImage, type ShipArt } from '../../js/modules/render/modern-ship-pictures.ts';
import { MODERN_SHIP_DESIGN_IDS } from '../../shared/ship-designs.ts';
import { shipLayers } from '../../js/modules/render/ship-layers.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';
import { newWorld } from '../helpers/world.ts';

class SlowImage {
  static made: SlowImage[] = [];
  naturalWidth = 0;
  complete = false;
  src = '';
  onload: (() => void) | null = null;
  constructor() { SlowImage.made.push(this); }
  finish(): void {
    this.complete = true;
    this.naturalWidth = 180;
    this.onload?.();
  }
}

const LOOK: ShipLook = { hull: '#123456', decal: '#abcdef', futuristicDesign: 'white', ...STANDARD_WEAPONS };

beforeEach(() => {
  SlowImage.made = [];
  vi.stubGlobal('Image', SlowImage);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('pictures of the drawn ships', () => {
  it('draws the chosen ship, with each weapon in the colour of what it fires', () => {
    const layers = shipLayers(newWorld(), LOOK, 'modern').map((layer) => ({ ...layer, visible: true }));
    const drawn = MODERN_SHIP_DESIGN_IDS.map((modernDesign) => modernShipSvg(layers, { ...LOOK, modernDesign }));
    expect(new Set(drawn).size).toBe(MODERN_SHIP_DESIGN_IDS.length);
    const fire = modernShipSvg(layers, { ...LOOK, weaponColours: { blaster: '#bb0001', beam: '#bb0002', ion: '#bb0003' } });
    for (const colour of ['#bb0001', '#bb0002', '#bb0003']) expect(fire).toContain(colour);
  });

  it('makes one picture for each Structural Integrity step, in the colours of the account', () => {
    const world = newWorld({ mode: 'endless' });
    const pictures = new ModernShipPictures(() => undefined);
    for (let level = 1; level <= 10; level += 1) {
      world.run.components.structuralIntegrity = level;
      const layers = shipLayers(world, LOOK, 'modern');
      pictures.get(layers, LOOK, false);
      pictures.get(layers, LOOK, false);
      expect(SlowImage.made.at(-1)?.src).toBe(shipImage(modernShipSvg(layers, LOOK)).src);
    }
    // The comparison makes a second image each time.
    expect(SlowImage.made).toHaveLength(20);
    expect(new Set(SlowImage.made.map((image) => image.src)).size).toBe(10);
  });

  it('shows the picture before while the next one loads, then asks for a frame', () => {
    const world = newWorld();
    const ready = vi.fn();
    const pictures = new ModernShipPictures(ready);
    const get = (): ShipArt | null => pictures.get(shipLayers(world, LOOK, 'modern'), LOOK, false);
    expect(get()).toBeNull();
    SlowImage.made[0]?.finish();
    expect(ready).toHaveBeenCalledTimes(1);
    expect(get()).toBe(SlowImage.made[0]);

    world.player.thrust = 1;
    expect(get()).toBe(SlowImage.made[0]);
    SlowImage.made[1]?.finish();
    expect(get()).toBe(SlowImage.made[1]);

    world.player.thrust = 0;
    expect(get()).toBe(SlowImage.made[0]);
    expect(SlowImage.made).toHaveLength(2);
  });

  it('keeps a limited number of pictures', () => {
    const world = newWorld();
    const pictures = new ModernShipPictures(() => undefined);
    const show = (n: number): void => {
      const look = { ...LOOK, hull: `#0000${n.toString(16).padStart(2, '0')}` };
      pictures.get(shipLayers(world, look, 'modern'), look, false);
    };
    for (let n = 0; n < 25; n += 1) show(n);
    show(24);
    expect(SlowImage.made).toHaveLength(25);
    show(0);
    expect(SlowImage.made).toHaveLength(26);
  });

  it('shows the Santa hull in season only', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 24), toFake: ['Date'] });
    const look: ShipLook = { ...LOOK, futuristicDesign: 'santa', modernDesign: 'scout' };
    const layers = shipLayers(newWorld(), look, 'modern');
    expect(modernShipSvg(layers, look)).toContain('data-ship-art="santa"');
    vi.setSystemTime(new Date(2026, 5, 1));
    expect(modernShipSvg(layers, look)).toContain('data-ship-art="scout"');
  });
});
