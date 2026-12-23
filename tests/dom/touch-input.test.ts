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

  /** Touch controls whose stick has its centre at 100, 100. */
  function controls() {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
    const els = {
      stick: document.createElement('div'),
      knob: document.createElement('div'),
      shield: document.createElement('button'),
      ion: document.createElement('button'),
      fire: document.createElement('button'),
      beam: document.createElement('button'),
    };
    els.stick.getBoundingClientRect = () => new DOMRect(40, 40, 120, 120);
    for (const el of [els.stick, els.fire, els.beam]) el.setPointerCapture = () => undefined;
    const send = (el: HTMLElement, type: string, pointerId: number, x = 0, y = 0): void => {
      const event = new Event(type);
      Object.defineProperties(event, { pointerId: { value: pointerId }, clientX: { value: x }, clientY: { value: y } });
      el.dispatchEvent(event);
    };
    const layout = (): void => {
      for (const frame of frames.splice(0)) frame(0);
    };
    return { input: new TouchInput(els), els, send, layout };
  }

  it('moves with the finger, up to full speed, and stops when it lifts', () => {
    const { input, els, send, layout } = controls();
    layout();
    send(els.stick, 'pointerdown', 1, 103, 100);
    expect(input.move).toEqual({ x: 0, y: 0 });
    send(els.stick, 'pointermove', 1, 130, 100);
    expect(input.move).toEqual({ x: 0.5, y: 0 });
    send(els.stick, 'pointermove', 1, 400, 100);
    expect(input.move).toEqual({ x: 1, y: 0 });
    send(els.stick, 'pointerup', 1);
    expect(input.move).toEqual({ x: 0, y: 0 });
    expect(els.knob.style.translate).toBe('0 0');
  });

  it('ignores a second finger on the stick', () => {
    const { input, els, send, layout } = controls();
    layout();
    send(els.stick, 'pointerdown', 1, 130, 100);
    send(els.stick, 'pointermove', 2, 100, 160);
    send(els.stick, 'pointerup', 2);
    expect(input.move).toEqual({ x: 0.5, y: 0 });
  });

  it('applies a touch made before the stick was measured, and measures once per frame', () => {
    const { input, els, send, layout } = controls();
    const measure = vi.spyOn(els.stick, 'getBoundingClientRect');
    window.dispatchEvent(new Event('resize'));
    send(els.stick, 'pointerdown', 1, 100, 130);
    expect(input.move).toEqual({ x: 0, y: 0 });
    layout();
    expect(measure).toHaveBeenCalledOnce();
    expect(input.move).toEqual({ x: 0, y: 0.5 });
  });

  it('holds fire and beam until their own finger lifts', () => {
    const { input, els, send } = controls();
    send(els.fire, 'pointerdown', 3);
    send(els.beam, 'pointerdown', 4);
    send(els.fire, 'pointerup', 4);
    expect([input.fireHeld, input.beamHeld]).toEqual([true, true]);
    send(els.fire, 'pointerup', 3);
    send(els.beam, 'pointercancel', 4);
    expect([input.fireHeld, input.beamHeld]).toEqual([false, false]);
  });

  it('hands over each power press once', () => {
    const { input, els } = controls();
    els.shield.click();
    els.ion.click();
    expect([input.takeShield(), input.takeShield()]).toEqual([true, false]);
    expect([input.takeIon(), input.takeIon()]).toEqual([true, false]);
  });
});
