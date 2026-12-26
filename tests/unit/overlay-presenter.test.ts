import { describe, expect, it, vi } from 'vitest';
import type { Effects } from '../../js/modules/render/effects.ts';
import { OverlayPresenter } from '../../js/modules/render/overlay-presenter.ts';
import type { DrawFrame } from '../../js/modules/render/presenter.ts';
import { newWorld } from '../helpers/world.ts';

/** Draws one frame of the overlay and tells how often it set the font. */
function fontsSet(popups: Effects['popups']): number {
  const font = vi.fn();
  const ctx = new Proxy({}, {
    get: () => () => undefined,
    set: (_target, key, value) => {
      if (key === 'font') font(value);
      return true;
    },
  }) as CanvasRenderingContext2D;
  const effects = { rings: [], particles: [], popups, flyers: [], hitTint: 0, flash: 0 } as unknown as Effects;
  const frame: DrawFrame = { ctx, dt: 0, time: 0, reducedMotion: false, width: 1280, height: 720, at: (body) => body.pos };
  new OverlayPresenter(effects, () => false).draw(frame, newWorld());
  return font.mock.calls.length;
}

describe('OverlayPresenter', () => {
  it('sets the font only when there is text to draw, because the browser then checks the styles of the page', () => {
    expect(fontsSet([])).toBe(0);
    expect(fontsSet([{ text: '100', x: 1, y: 1, life: 1 }])).toBe(1);
  });
});
