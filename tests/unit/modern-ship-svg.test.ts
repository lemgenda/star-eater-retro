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
});
