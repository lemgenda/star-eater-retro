import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { ModernEffectsLayer } from '../../js/modules/render/modern-effects-layer.ts';
import { OverlayPresenter } from '../../js/modules/render/overlay-presenter.ts';

describe('Modern SVG effects surface', () => {
  it('mounts a decorative, non-interactive SVG surface and disposes it', () => {
    const doc = new JSDOM('').window.document;
    const parent = doc.createElement('div');
    const canvas = doc.createElement('canvas');
    parent.append(canvas);
    const layer = new ModernEffectsLayer(canvas, new SpriteCache(), () => ({ hull: '#ffffff', decal: null } as never));
    const host = parent.querySelector('.modern-effects-layer');
    expect(host?.getAttribute('aria-hidden')).toBe('true');
    expect(host?.querySelector('svg')?.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    layer.dispose();
    expect(parent.querySelector('.modern-effects-layer')).toBeNull();
  });
  it('keeps the Canvas overlay disabled while Modern uses the SVG surface', () => {
    const presenter = new OverlayPresenter(new Effects(), () => true);
    expect(() => { presenter.draw({} as never, {} as never); }).not.toThrow();
  });
  it('renders effect state in arena coordinates and clears on a null world', () => {
    const doc = new JSDOM('').window.document;
    const parent = doc.createElement('div');
    const canvas = doc.createElement('canvas');
    parent.append(canvas);
    const layer = new ModernEffectsLayer(canvas, new SpriteCache(), () => ({ hull: '#ffffff', decal: null } as never));
    const fx = new Effects();
    fx.ring({ x: 120, y: 80 }, '#7fd4ff', 10, 90, 1, 4);
    fx.popup({ x: 200, y: 100 }, '+250');
    fx.burst({ x: 300, y: 140 }, '#ffd23f', 3, 10);
    const world = { player: { pos: { x: 640, y: 360 }, warped: 0 }, bosses: [{ id: 1, dead: false, pos: { x: 400, y: 200 }, vulnerable: 1, transition: 1, def: { size: 100 } }], powers: { ring: { origin: { x: 500, y: 300 }, radius: 40, maxRadius: 100 } }, purpleWaves: [{ origin: { x: 300, y: 300 }, radius: 60, maxRadius: 120 }], config: { rules: { arena: { width: 1280, height: 720 }, collectables: { rareCue: [] } } }, collectables: [], run: { mode: 'campaign', plan: { kind: 'normal' } }, flow: { phase: 'active' } } as never;
    layer.render(world, fx, 1280, 720, 1, false);
    const svg = parent.querySelector('svg');
    expect(svg?.getAttribute('viewBox')).toBe('0 0 1280 720');
    expect(svg?.querySelectorAll('circle')).toHaveLength(7);
    expect(svg?.querySelectorAll('rect').length).toBeGreaterThan(0);
    expect(svg?.querySelector('text')?.textContent).toBe('+250');
    layer.render(null, fx, 1280, 720, 1, false);
    expect(svg?.childElementCount).toBe(0);
    layer.dispose();
  });
});
