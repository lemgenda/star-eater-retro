/** The shape and the entries of the round menu of the sandbox. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FIELD_GROUPS } from '../../sandbox/difficulty-fields.ts';
import { BANDS, fanSegments, menuPlace, nameCurves, nameLines, segmentPath } from '../../sandbox/menu/menu-geometry.ts';
import { MENU_PAGES, partsOf } from '../../sandbox/menu/menu-pages.ts';
import { pixelColour } from '../../sandbox/menu/menu-pixels.ts';
import { soundGroups } from '../../sandbox/sound-names.ts';

const html = (href: string): string => readFileSync(join(import.meta.dirname, '../../sandbox', href), 'utf8');

describe('the entries of the round menu', () => {
  it.each(MENU_PAGES)('lead to a part of the page: $id', ({ id, href }) => {
    const shown = [...html(href).matchAll(/data-part="(\w+)"/gu)].map(([, part]) => part ?? '');
    const made = id === 'difficulty' ? FIELD_GROUPS.map(({ part }) => part) : id === 'sounds' ? soundGroups().map(({ part }) => part) : [];
    expect([...shown, ...made].sort()).toEqual(partsOf(id).map((part) => part.id).sort());
  });

  it('name no part twice on a page', () => {
    for (const { id } of MENU_PAGES) {
      const names = partsOf(id).map(({ name }) => name);
      expect(new Set(names).size).toBe(names.length);
    }
  });
});

describe('the shape of the round menu', () => {
  it('puts the parts around the direction of their page, side by side', () => {
    const fan = fanSegments(3, 90);
    expect(fan.map(({ mid }) => mid)).toEqual([56, 90, 124]);
    const full = fanSegments(11, 270);
    expect(full.reduce((sum, { width }) => sum + width, 0)).toBeCloseTo(342);
  });

  it('draws a segment as two arcs, and a share of one from where the last ended', () => {
    const segment = { mid: 0, width: 90 };
    expect(segmentPath(BANDS.ring, segment)).toMatch(/^M[\d. ]+A134 134 0 0 1 [\d. ]+L[\d. ]+A82 82 0 0 0 [\d. ]+Z$/u);
    const end = /A134 134 0 0 1 ([\d. ]+)L/u.exec(segmentPath(BANDS.ring, segment, 0, 0.5))?.[1];
    expect(segmentPath(BANDS.ring, segment, 0.5, 1).startsWith(`M${end ?? '-'}A`)).toBe(true);
  });

  it('turns the names in the lower half, so that none stands on its head', () => {
    expect(nameCurves(BANDS.ring, 0, 1, 17, 0.34)[0]).toContain(' 0 0 1 ');
    expect(nameCurves(BANDS.ring, 180, 1, 17, 0.34)[0]).toContain(' 0 0 0 ');
    expect(nameCurves(BANDS.ring, -90, 2, 17, 0.34)).toHaveLength(2);
  });

  it('breaks a long name where both lines are shortest', () => {
    expect(nameLines('Bosses and enemies', 30)).toEqual(['Bosses and enemies']);
    expect(nameLines('Bosses and enemies', 10)).toEqual(['Bosses and', 'enemies']);
    expect(nameLines('Upgrades', 3)).toEqual(['Upgrades']);
  });

  it.each([[1280, 720], [844, 390], [390, 844], [360, 640]])('fits a screen of %i by %i in every state', (width, height) => {
    for (const state of ['closed', 'open', 'mini'] as const) {
      const { x, y, scale } = menuPlace(state, width, height);
      const reach = (state === 'closed' ? BANDS.hub : BANDS.fan).outer * scale;
      expect(Math.min(x, y) - reach).toBeGreaterThanOrEqual(0);
      expect(x + reach).toBeLessThanOrEqual(width);
      expect(y + reach).toBeLessThanOrEqual(height);
    }
  });
});

describe('the pixels of the round menu', () => {
  const ring = (lit: boolean) => [{ icon: 'ship', iconSize: 16, lit, mid: 0, width: 90 }] as const;
  /** Straight up from the middle, in the middle of the ring. */
  const above = [115, 61] as const;

  it('leave the space between the rings open', () => {
    expect(pixelColour(115, 80, BANDS.ring, ring(false), -1)).toBeNull();
    expect(pixelColour(115, 168, BANDS.ring, ring(false), -1)).toBeNull();
  });

  it('light the segment under the pointer, and the frame of the one on show', () => {
    expect(pixelColour(...above, BANDS.ring, ring(false), -1)).toBe('#2a1a4a');
    expect(pixelColour(...above, BANDS.ring, ring(false), 0)).toBe('#6b32a0');
    expect(pixelColour(115, 48, BANDS.ring, ring(true), -1)).toBe('#ffd23f');
    expect(pixelColour(115, 48, BANDS.ring, ring(false), -1)).toBe('#a87d1c');
  });

  it('fill the hub', () => {
    expect(pixelColour(115, 115, BANDS.hub, ring(false), -1)).toBe('#160c2c');
    expect(pixelColour(115, 115, BANDS.hub, ring(false), 0)).toBe('#4a2a80');
    expect(pixelColour(115, 87, BANDS.hub, ring(false), -1)).toBe('#35d6c8');
  });
});
