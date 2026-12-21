import { describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import { RetroHudLayer } from '../../js/modules/render/retro-hud-layer.ts';

describe('Retro canvas HUD', () => {
  it('paints decorative HUD visuals while retaining semantic DOM content', () => {
    const doc = new JSDOM('<main class="game"><ul class="hud"><li class="hud-item"><span class="hud-label">Score</span><output class="hud-value">1250</output></li></ul><button type="button" aria-label="Pause">Pause</button></main>').window.document;
    const host = doc.querySelector<HTMLElement>('.game');
    if (host === null) throw new Error('Missing game root');
    const item = host.querySelector<HTMLElement>('.hud-item');
    if (item === null) throw new Error('Missing HUD item');
    const bounds = (width: number, height: number): DOMRect =>
      ({ left: 10, top: 20, right: 10 + width, bottom: 20 + height, width, height, x: 10, y: 20, toJSON: () => ({}) });
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(bounds(800, 600));
    vi.spyOn(item, 'getBoundingClientRect').mockReturnValue(bounds(180, 32));
    const fillRect = vi.fn();
    const fillText = vi.fn();
    const ctx = {
      setTransform: vi.fn(), clearRect: vi.fn(), fillRect, strokeRect: vi.fn(),
      fillText, drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
    const view = doc.defaultView;
    if (view === null) throw new Error('Missing DOM window');
    vi.spyOn(view.HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx);
    const layer = new RetroHudLayer(host);
    const canvas = host.querySelector<HTMLCanvasElement>('.retro-hud-layer');
    expect(canvas?.getAttribute('aria-hidden')).toBe('true');
    layer.render(true);
    expect(fillRect.mock.calls.length).toBeGreaterThan(0);
    expect(fillText.mock.calls).toContainEqual(['Score', expect.any(Number), expect.any(Number), expect.any(Number)]);
    expect(fillText.mock.calls).toContainEqual(['1250', expect.any(Number), expect.any(Number), expect.any(Number)]);
    expect(host.querySelector('.hud-item')?.textContent).toContain('Score');
    expect(host.querySelector('output')?.textContent).toBe('1250');
    expect(host.querySelector('button')?.getAttribute('aria-label')).toBe('Pause');
    layer.render(false);
    expect(canvas?.hidden).toBe(true);
    layer.dispose();
    expect(host.querySelector('.retro-hud-layer')).toBeNull();
  });
});
