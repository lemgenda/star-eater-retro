import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { generateBackgroundLayout } from '../../js/modules/ui/parallax.ts';

const OBJECTS = readdirSync(join(process.cwd(), 'assets/images/styles/futuristic/background/spawnable-objects'));

describe('Futuristic background layout', () => {
  it('uses all six base tiles and always assigns a Stars image to every cell', () => {
    const layout = generateBackgroundLayout(() => 0.5);
    expect(layout).toHaveLength(6);
    expect(new Set(layout.map((tile) => tile.base)).size).toBe(6);
    for (const tile of layout) expect(tile.stars).toMatch(/^paralax-layer-stars-tile0[1-4]\.webp$/u);
  });

  it('assigns Gasses and Galaxy Objects to at least one and at most six cells', () => {
    for (const random of [() => 0, () => 0.999999]) {
      const layout = generateBackgroundLayout(random);
      expect(layout.filter((tile) => tile.gas !== null).length).toBeGreaterThanOrEqual(1);
      expect(layout.filter((tile) => tile.gas !== null).length).toBeLessThanOrEqual(6);
      expect(layout.filter((tile) => tile.galaxy !== null).length).toBeGreaterThanOrEqual(1);
      expect(layout.filter((tile) => tile.galaxy !== null).length).toBeLessThanOrEqual(6);
    }
  });

  it('uses only the four prepared variants for each optional layer', () => {
    const layout = generateBackgroundLayout(() => 0.73);
    for (const tile of layout) {
      expect(tile.gas === null || /^paralax-layer-gas-tile0[1-4]\.webp$/u.test(tile.gas)).toBe(true);
      expect(tile.galaxy === null || /^paralax-layer-glaxy-object-tile-0[0-3]?\d?\.webp$/u.test(tile.galaxy)).toBe(true);
      expect(tile.object === null).toBe(tile.galaxy === null);
      if (tile.object !== null) expect(OBJECTS).toContain(tile.object);
    }
  });

  it('can pick every shipped space object, first to last', () => {
    expect(OBJECTS).toHaveLength(18);
    const picked = new Set<string>();
    for (let step = 0; step < 100; step++) {
      for (const tile of generateBackgroundLayout(() => step / 100)) if (tile.object !== null) picked.add(tile.object);
    }
    expect([...picked].sort()).toEqual([...OBJECTS].sort());
  });

  it('lets neighbouring Futuristic tiles overlap and fades only their still picture', () => {
    const css = readFileSync(join(import.meta.dirname, '..', '..', 'css', 'components', 'starfield.css'), 'utf8');
    const rule = (selector: string): string => css.split(`\n${selector} {`)[1]?.split('}')[0] ?? '';
    expect(rule('.futuristic-tile')).toContain('margin: -10%');
    expect(rule('.futuristic-tile')).not.toContain('mask');
    expect(rule('.futuristic-layer-base .futuristic-tile')).toContain('mask-composite: intersect');
  });
});
