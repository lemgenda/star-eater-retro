/**
 * @vitest-environment jsdom
 *
 * The Futuristic parallax compositor owns six tile cells and refreshes the
 * generated layout when the simulation enters a new level.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { World } from '../../js/modules/world/types.ts';
import { Parallax } from '../../js/modules/ui/parallax.ts';

/** The pictures of one layer of Modern with their places. */
function pictures(root: HTMLElement, layer: string): { url: string; at: string }[] {
  const style = root.querySelector<HTMLElement>(`.modern-layer-${layer}`)?.style;
  const places = style?.backgroundPosition.split(', ') ?? [];
  return [...(style?.backgroundImage ?? '').matchAll(/url\("?([^")]+)"?\)/gu)].map((match, index) => ({ url: match[1] ?? '', at: places[index] ?? '' }));
}

/** The tiles of one layer of Retro or Futuristic that show a picture. */
const shownTiles = (root: HTMLElement, style: string, layer: string): HTMLElement[] =>
  [...root.querySelectorAll<HTMLElement>(`.${style}-layer-${layer} > *`)].filter((element) => element.style.backgroundImage !== 'none');

describe('Futuristic parallax compositor', () => {
  it.each(['retro', 'futuristic'] as const)('holds the six tiles of %s in five layers, so five are blended and moved and not thirty', (style) => {
    const root = document.createElement('div');
    new Parallax(root);
    const layers = [...root.querySelectorAll(`.${style}-background > *`)];
    expect(layers.map((element) => element.className.split('-').at(-1))).toEqual(['base', 'stars', 'gas', 'galaxy', 'object']);
    for (const layer of layers) expect(layer.querySelectorAll(`.${style}-tile`)).toHaveLength(6);
    expect(root.dataset['backgroundLevel']).toBe('0');
  });

  it('holds the six cells of Modern in five layers, every picture whole', () => {
    const root = document.createElement('div');
    new Parallax(root);
    expect([...root.querySelectorAll('.modern-background > *')].map((element) => element.className.split('-').at(-1))).toEqual(['base', 'stars', 'gas', 'galaxy', 'object']);
    const base = pictures(root, 'base');
    expect(new Set(base.map(({ url }) => url)).size).toBe(6);
    expect(base.map(({ at }) => at)).toEqual(['8% 0%', '50% 0%', '92% 0%', '8% 100%', '50% 100%', '92% 100%']);
    expect(pictures(root, 'stars')).toHaveLength(2);
    // A cropped picture ends in a straight line across the arena.
    const rules = readFileSync(join(process.cwd(), 'css/components/starfield.css'), 'utf8').split('}').filter((rule) => rule.includes('\n.modern-'));
    expect(rules.length).toBeGreaterThan(5);
    for (const rule of rules) expect(rule).not.toMatch(/background-size: (cover|100%)|mask/u);
  });

  it('guarantees visible gas, galaxy and object layers in Retro and Modern even when random picks omit every cell', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      for (const style of ['retro', 'modern'] as const) {
        document.body.dataset['style'] = style;
        const root = document.createElement('div');
        new Parallax(root);
        for (const layer of ['gas', 'galaxy', 'object'] as const) {
          const visible = style === 'modern' ? pictures(root, layer) : shownTiles(root, style, layer);
          expect(visible.length, `${style} should retain at least one visible ${layer} cell`).toBeGreaterThan(0);
        }
      }
    } finally {
      random.mockRestore();
      delete document.body.dataset['style'];
    }
  });

  it('draws one whole transparent sprite per object cell in every style', () => {
    const root = document.createElement('div');
    new Parallax(root);
    for (const style of ['retro', 'futuristic'] as const) {
      const shown = shownTiles(root, style, 'object');
      expect(shown.length, style).toBeGreaterThan(0);
      for (const element of shown) {
        expect(element.style.backgroundImage, style).toMatch(new RegExp(`styles/${style}/background/spawnable-objects/[a-z-]+\\.webp`, 'u'));
        const position = /^(\d+)% (\d+)%$/u.exec(element.style.backgroundPosition);
        for (const percent of [Number(position?.[1]), Number(position?.[2])]) {
          expect(percent, style).toBeGreaterThanOrEqual(15);
          expect(percent, style).toBeLessThanOrEqual(85);
        }
      }
    }
    const objects = pictures(root, 'object');
    expect(objects).toHaveLength(pictures(root, 'galaxy').length);
    for (const { url, at } of objects) {
      expect(url).toMatch(/styles\/modern\/background\/spawnable-objects\/[a-z-]+\.webp/u);
      for (const percent of at.split(' ').map((part) => Number.parseFloat(part))) {
        expect(percent).toBeGreaterThanOrEqual(5);
        expect(percent).toBeLessThanOrEqual(95);
      }
    }
    const starfield = readFileSync(join(process.cwd(), 'css/components/starfield.css'), 'utf8');
    expect(starfield.match(/background-size: auto 50%;/gu)).toHaveLength(2);
    expect(starfield).not.toContain('300% 300%');
  });

  it('regenerates the composition on level changes and updates parallax offsets', () => {
    const root = document.createElement('div');
    const parallax = new Parallax(root);
    const world = {
      run: { level: 7 },
      config: { rules: { arena: { width: 1280, height: 720 } } },
      player: { pos: { x: 960, y: 180 } },
    } as unknown as World;

    parallax.update(world);
    expect(root.dataset['backgroundLevel']).toBe('7');
    // Against the ship, the far layers slowest; the ground stands still.
    const speeds = { retro: [5, 15, 25, 25], modern: [5, 15, 25, 25], futuristic: [5, 13, 25, 25] };
    for (const [style, expected] of Object.entries(speeds)) {
      const moved = [...root.querySelectorAll<HTMLElement>(`.${style}-background > *`)].map((element) => element.style.transform);
      expect(moved, style).toEqual(['', ...expected.map((speed) => `translate3d(${(-speed / 2).toFixed(2)}px, ${(speed / 2).toFixed(2)}px, 0)`)]);
    }
    parallax.update(null);
    expect(root.dataset['backgroundLevel']).toBe('7');
  });

  it.each(['retro', 'modern', 'futuristic'])('changes %s layer by layer at the start of a level, never all pictures in one frame', (style) => {
    const root = document.createElement('div');
    const parallax = new Parallax(root);
    const world = {
      run: { level: 7 },
      config: { rules: { arena: { width: 1280, height: 720 } } },
      player: { pos: { x: 640, y: 360 } },
    } as unknown as World;
    const layers = (): string[] => [...root.querySelectorAll(`.${style}-background > *`)].map((element) => element.outerHTML);
    let before = layers();
    let changed = 0;
    for (let frame = 0; frame < 20; frame++) {
      parallax.update(world);
      const after = layers();
      const now = after.filter((html, index) => html !== before[index]).length;
      expect(now).toBeLessThanOrEqual(1);
      changed += now;
      before = after;
    }
    expect(changed).toBeGreaterThanOrEqual(3);
  });
});
