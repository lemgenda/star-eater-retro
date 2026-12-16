/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from 'vitest';
import { TouchInput } from '../../js/modules/input/touch-input.ts';

describe('TouchInput', () => {
  it('caches joystick geometry before pointerdown instead of forcing layout in the handler', () => {
    const stick = document.createElement('div');
    const knob = document.createElement('div');
    const shield = document.createElement('button');
    const ion = document.createElement('button');
    const fire = document.createElement('button');
    const beam = document.createElement('button');
    const rect = vi.fn(() => ({
      left: 10,
      top: 20,
      width: 120,
      height: 120,
      right: 130,
      bottom: 140,
      x: 10,
      y: 20,
      toJSON: () => ({}),
    }));
    stick.getBoundingClientRect = rect;
    const capture = vi.fn();
    stick.setPointerCapture = capture;

    const scheduled: { callback?: FrameRequestCallback } = {};
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      scheduled.callback = callback;
      return 1;
    });
    new TouchInput({ stick, knob, shield, ion, fire, beam });
    expect(rect).not.toHaveBeenCalled();
    scheduled.callback?.(0);
    expect(rect).toHaveBeenCalledOnce();

    const down = new Event('pointerdown') as PointerEvent;
    Object.defineProperties(down, {
      pointerId: { value: 1 },
      clientX: { value: 70 },
      clientY: { value: 80 },
    });
    stick.dispatchEvent(down);

    expect(rect).toHaveBeenCalledOnce();
    expect(capture).toHaveBeenCalledWith(1);
    expect(knob.style.translate).toBe('0px 0px');
  });
});
