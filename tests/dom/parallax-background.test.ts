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

  it('provides six Modern WebP tile cells alongside the Retro tile compositor', () => {
    document.body.dataset['style'] = 'modern';
    const root = document.createElement('div');
    const parallax = new Parallax(root);
    expect(root.querySelectorAll('.modern-tile')).toHaveLength(6);
    expect(root.querySelectorAll('.modern-tile-base')).toHaveLength(6);
    expect(root.querySelectorAll('.modern-tile-stars')).toHaveLength(6);
    expect(root.querySelectorAll('.modern-tile-gas')).toHaveLength(6);
    expect(root.querySelectorAll('.modern-tile-galaxy')).toHaveLength(6);
    expect(root.querySelectorAll('.modern-tile-object')).toHaveLength(6);
    expect(root.querySelector('.star-layer-far')).toBeNull();
    expect(parallax).toBeInstanceOf(Parallax);
    delete document.body.dataset['style'];
  });

  it('guarantees visible gas, galaxy and object layers in Retro and Modern even when random picks omit every cell', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      for (const style of ['retro', 'modern'] as const) {
        document.body.dataset['style'] = style;
        const root = document.createElement('div');
        new Parallax(root);
        for (const layer of ['gas', 'galaxy', 'object'] as const) {
          const visible = [...root.querySelectorAll<HTMLElement>(`.${style}-tile-${layer}`)]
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
    for (const style of ['retro', 'modern', 'futuristic'] as const) {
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
    const starfield = readFileSync(join(process.cwd(), 'css/components/starfield.css'), 'utf8');
    expect(starfield.match(/background-size: auto 50%;/gu)).toHaveLength(3);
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
