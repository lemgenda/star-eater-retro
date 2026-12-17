import { describe, expect, it } from 'vitest';
import { buildModernShipSvg } from '../../shared/modern-ship-svg.ts';

describe('shared Modern ship SVG', () => {
  it('uses the independent hull and decal colours', () => {
    const svg = buildModernShipSvg('#123456', '#abcdef', 5);
    expect(svg).toContain('fill="#123456"');
    expect(svg).toContain('fill="#abcdef"');
    expect(svg).toContain('stroke="#abcdef"');
  });

  it('uses the hull colour for decals when decal colour is disabled', () => {
    const svg = buildModernShipSvg('#123456', null, 5);
    expect(svg).toContain('fill="#123456"');
    expect(svg).not.toContain('fill="null"');
  });

  it('changes wing span with Structural Integrity and clamps invalid ranks', () => {
    const low = buildModernShipSvg('#123456', null, 1);
    const high = buildModernShipSvg('#123456', null, 10);
    expect(low).toContain('35.4');
    expect(high).toContain('48');
    expect(buildModernShipSvg('#123456', null, 99)).toContain('48');
  });

  it('rejects non-hex colour strings before interpolating SVG attributes', () => {
    const svg = buildModernShipSvg('red" onload="alert(1)', null, 5);
    expect(svg).toContain('fill="#cbd5e1"');
    expect(svg).not.toContain('onload');
  });

  it('produces distinct, clamped geometry for every supported hull rank', () => {
    const spans = Array.from({ length: 10 }, (_, index) => {
      const rank = index + 1;
      const svg = buildModernShipSvg('#123456', '#abcdef', rank);
      const match = /L (\d+(?:\.\d+)?),-34/u.exec(svg);
      if (match?.[1] === undefined) throw new Error(`Missing wing span for hull rank ${String(rank)}`);
      return Number(match[1]);
    });
    expect(spans).toEqual([35.4, 36.8, 38.2, 39.6, 41, 42.4, 43.8, 45.2, 46.6, 48]);
    expect(new Set(spans).size).toBe(10);
  });

  it('keeps decal-off output independent of a previously selected decal colour', () => {
    const withDecal = buildModernShipSvg('#123456', '#abcdef', 7);
    const withoutDecal = buildModernShipSvg('#123456', null, 7);
    expect(withDecal).toContain('fill="#abcdef"');
    expect(withoutDecal).not.toContain('#abcdef');
    expect(withoutDecal).toContain('fill="#123456"');
    expect(withoutDecal).toContain('stroke="#123456"');
  });
});
