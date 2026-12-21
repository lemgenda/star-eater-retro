import { describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import { RetroHudLayer } from '../../js/modules/render/retro-hud-layer.ts';

describe('Retro canvas HUD', () => {
  it('paints decorative HUD visuals while retaining semantic DOM content', () => {
    const doc = new JSDOM('<main class="game"><ul class="hud"><li class="hud-item"><span class="hud-label">Score</span><output class="hud-value">1250</output><meter min="0" max="100" value="50"></meter></li><li class="hud-item" hidden><span class="hud-label">Hidden value</span></li></ul><ul><li class="power"><span data-i18n="hud.radar">Radar</span><span class="power-status">locked</span></li></ul><div class="boss-bar"><label>Overlord</label><progress max="100" value="25"></progress></div><button type="button" aria-label="Pause">Pause</button><button type="button" aria-label="Mute" aria-pressed="false">Mute</button></main>').window.document;
    const host = doc.querySelector<HTMLElement>('.game');
    if (host === null) throw new Error('Missing game root');
    const item = host.querySelector<HTMLElement>('.hud-item');
    const power = host.querySelector<HTMLElement>('.power');
    const boss = host.querySelector<HTMLElement>('.boss-bar');
    if (item === null || power === null || boss === null) throw new Error('Missing HUD fixture');
    const bounds = (width: number, height: number): DOMRect =>
      ({ left: 10, top: 20, right: 10 + width, bottom: 20 + height, width, height, x: 10, y: 20, toJSON: () => ({}) });
    vi.spyOn(host, 'getBoundingClientRect').mockReturnValue(bounds(800, 600));
    vi.spyOn(item, 'getBoundingClientRect').mockReturnValue(bounds(180, 32));
    vi.spyOn(power, 'getBoundingClientRect').mockReturnValue(bounds(160, 32));
    vi.spyOn(boss, 'getBoundingClientRect').mockReturnValue(bounds(200, 40));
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
    expect(fillRect.mock.calls).toContainEqual([16, 47, 168, 3]);
    expect(fillRect.mock.calls).toContainEqual([16, 47, 84, 3]);
    expect(fillRect.mock.calls).toContainEqual([16, 55, 188, 3]);
    expect(fillRect.mock.calls).toContainEqual([16, 55, 47, 3]);
    expect(fillRect.mock.calls.length).toBeGreaterThan(2);
    expect(fillText.mock.calls).toContainEqual(['Score', expect.any(Number), expect.any(Number), expect.any(Number)]);
    expect(fillText.mock.calls).toContainEqual(['1250', expect.any(Number), expect.any(Number), expect.any(Number)]);
    expect(fillText.mock.calls).toContainEqual(['Radar', expect.any(Number), expect.any(Number), expect.any(Number)]);
    expect(fillText.mock.calls).toContainEqual(['locked', expect.any(Number), expect.any(Number), expect.any(Number)]);
    expect(fillText.mock.calls).toContainEqual(['Overlord', expect.any(Number), expect.any(Number), expect.any(Number)]);
    expect(fillText.mock.calls.some(([value]) => value === 'Hidden value')).toBe(false);
    expect(host.querySelector('.hud-item')?.textContent).toContain('Score');
    expect(host.querySelector('output')?.textContent).toBe('1250');
    const pause = host.querySelector<HTMLButtonElement>('button[aria-label="Pause"]');
    const mute = host.querySelector<HTMLButtonElement>('button[aria-label="Mute"]');
    expect(pause?.getAttribute('aria-label')).toBe('Pause');
    expect(mute?.getAttribute('aria-pressed')).toBe('false');
    pause?.focus();
    expect(doc.activeElement).toBe(pause);
    mute?.focus();
    expect(doc.activeElement).toBe(mute);
    layer.render(false);
    expect(canvas?.hidden).toBe(true);
    layer.dispose();
    expect(host.querySelector('.retro-hud-layer')).toBeNull();
  });
});
