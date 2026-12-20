/**
 * @vitest-environment jsdom
 *
 * The Futuristic parallax compositor owns six tile cells and refreshes the
 * generated layout when the simulation enters a new level.
 */
import { describe, expect, it } from 'vitest';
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
