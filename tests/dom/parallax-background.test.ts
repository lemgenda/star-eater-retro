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

describe('Futuristic parallax compositor', () => {
  it('creates six base/stars/gas/galaxy tile cells', () => {
    const root = document.createElement('div');
    const parallax = new Parallax(root);
    expect(parallax).toBeInstanceOf(Parallax);
    expect(root.querySelectorAll('.futuristic-tile')).toHaveLength(6);
    expect(root.querySelectorAll('.futuristic-tile-base')).toHaveLength(6);
    expect(root.querySelectorAll('.futuristic-tile-stars')).toHaveLength(6);
    expect(root.querySelectorAll('.futuristic-tile-object')).toHaveLength(6);
    expect(root.dataset['backgroundLevel']).toBe('0');
  });

  it('provides six Retro WebP tile cells with independent star, gas, galaxy and object layers', () => {
    document.body.dataset['style'] = 'retro';
    const root = document.createElement('div');
    const parallax = new Parallax(root);
    expect(root.querySelectorAll('.retro-tile')).toHaveLength(6);
    expect(root.querySelectorAll('.retro-tile-base')).toHaveLength(6);
    expect(root.querySelectorAll('.retro-tile-stars')).toHaveLength(6);
    expect(root.querySelectorAll('.retro-tile-gas')).toHaveLength(6);
    expect(root.querySelectorAll('.retro-tile-galaxy')).toHaveLength(6);
    expect(root.querySelectorAll('.retro-tile-object')).toHaveLength(6);
    expect(root.querySelector('.star-layer-far')).toBeNull();
    expect(parallax).toBeInstanceOf(Parallax);
    delete document.body.dataset['style'];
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
          const visible = style === 'modern' ? pictures(root, layer) : [...root.querySelectorAll<HTMLElement>(`.${style}-tile-${layer}`)]
            .filter((element) => !element.hidden);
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
      const shown = [...root.querySelectorAll<HTMLElement>(`.${style}-tile-object`)].filter((element) => !element.hidden);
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
    expect(root.style.getPropertyValue('--px')).toBe('0.500');
    expect(root.style.getPropertyValue('--py')).toBe('-0.500');
    parallax.update(null);
    expect(root.dataset['backgroundLevel']).toBe('7');
  });
});
