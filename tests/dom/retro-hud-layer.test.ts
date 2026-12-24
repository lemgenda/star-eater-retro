/**
 * The canvas-painted Retro HUD.
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RetroHudLayer } from '../../js/modules/render/retro-hud-layer.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

/** The words painted for one counter whose label is `labelWidth` pixels wide. */
function painted(labelWidth: number): string[] {
  document.body.innerHTML = '<main><p class="hud-item"><span class="hud-label">Score</span><span class="hud-value">120</span></p></main>';
  const words: string[] = [];
  const context = new Proxy({}, {
    get: (_target, key) => (text: string) => {
      if (key === 'fillText') words.push(text);
    },
    set: () => true,
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as never);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function size(this: Element) {
    return new DOMRect(0, 0, this.className === 'hud-label' ? labelWidth : 80, 20);
  });
  const host = document.querySelector('main');
  if (host === null) throw new Error('no host');
  new RetroHudLayer(host).render(true);
  return words;
}

describe('Retro HUD layer', () => {
  it('paints a label and its value', () => {
    expect(painted(40)).toEqual(['Score', '120']);
  });

  it('leaves out a label that is kept for screen readers only', () => {
    expect(painted(1)).toEqual(['120']);
  });
});
