/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from 'vitest';
import { guardTouchPlay, TouchInput } from '../../js/modules/input/touch-input.ts';

describe('TouchInput', () => {
  /** Touch controls whose stick rests with its centre at 100, 100. */
  function controls(scale = 1) {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', () => frames.splice(0));
    const els = {
      zone: document.createElement('div'),
      stick: document.createElement('div'),
      knob: document.createElement('div'),
      shield: document.createElement('button'),
      ion: document.createElement('button'),
      fire: document.createElement('button'),
      beam: document.createElement('button'),
    };
    els.stick.getBoundingClientRect = () => new DOMRect(40, 40, 120, 120);
    for (const el of [els.zone, els.fire, els.beam]) el.setPointerCapture = () => undefined;
    const send = (el: HTMLElement, type: string, pointerId: number, x = 0, y = 0): void => {
      const event = new Event(type);
      Object.defineProperties(event, { pointerId: { value: pointerId }, clientX: { value: x }, clientY: { value: y } });
      el.dispatchEvent(event);
    };
    const layout = (): void => {
      for (const frame of frames.splice(0)) frame(0);
    };
    return { input: new TouchInput(els, () => scale), els, send, layout };
  }

  it('steers from where the thumb lands, up to full speed, and stops when it lifts', () => {
    const { input, els, send, layout } = controls();
    send(els.zone, 'pointerdown', 1, 150, 40);
    expect(input.move).toEqual({ x: 0, y: 0 });
    send(els.zone, 'pointermove', 1, 153, 40);
    expect(input.move).toEqual({ x: 0, y: 0 });
    send(els.zone, 'pointermove', 1, 180, 40);
    expect(input.move).toEqual({ x: 0.5, y: 0 });
    send(els.zone, 'pointermove', 1, 600, 40);
    expect(input.move).toEqual({ x: 1, y: 0 });
    layout();
    expect(els.stick.style.translate).toBe('50px -60px');
    send(els.zone, 'pointerup', 1);
    expect(input.move).toEqual({ x: 0, y: 0 });
    expect([els.stick.style.translate, els.knob.style.translate]).toEqual(['0 0', '0 0']);
  });

  it('measures the stick in the next frame, not in the touch handler', () => {
    const { els, send, layout } = controls();
    const measure = vi.spyOn(els.stick, 'getBoundingClientRect');
    send(els.zone, 'pointerdown', 1, 150, 40);
    expect(measure).not.toHaveBeenCalled();
    layout();
    expect(measure).toHaveBeenCalledOnce();
    // A tap shorter than a frame leaves the stick at rest.
    send(els.zone, 'pointerup', 1);
    send(els.zone, 'pointerdown', 2, 150, 40);
    send(els.zone, 'pointerup', 2);
    layout();
    expect(els.stick.style.translate).toBe('0 0');
  });

  it('ignores a second finger in the zone', () => {
    const { input, els, send } = controls();
    send(els.zone, 'pointerdown', 1, 100, 100);
    send(els.zone, 'pointerdown', 2, 20, 20);
    send(els.zone, 'pointermove', 1, 130, 100);
    send(els.zone, 'pointermove', 2, 100, 160);
    send(els.zone, 'pointerup', 2);
    expect(input.move).toEqual({ x: 0.5, y: 0 });
  });

  it('needs a longer way for full speed when the controls are larger', () => {
    const { input, els, send } = controls(1.25);
    send(els.zone, 'pointerdown', 1, 0, 0);
    send(els.zone, 'pointermove', 1, 60, 0);
    expect(input.move).toEqual({ x: 0.8, y: 0 });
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

  it('uses a power the moment a finger lands, while another finger steers', () => {
    const { input, els, send } = controls();
    send(els.zone, 'pointerdown', 1, 100, 100);
    send(els.zone, 'pointermove', 1, 130, 100);
    // Browsers send no click for a second finger.
    send(els.shield, 'pointerdown', 2);
    send(els.ion, 'pointerdown', 3);
    expect([input.takeShield(), input.takeIon()]).toEqual([true, true]);
    expect(input.move).toEqual({ x: 0.5, y: 0 });
    // The click that follows a single tap is the same press.
    els.shield.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    expect(input.takeShield()).toBe(false);
  });

  it('keeps the long-press menu of the browser away', () => {
    const { els } = controls();
    const menu = new Event('contextmenu', { cancelable: true });
    els.fire.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
  });

  it('hands over each power press once', () => {
    const { input, els } = controls();
    els.shield.click();
    els.ion.click();
    expect([input.takeShield(), input.takeShield()]).toEqual([true, false]);
    expect([input.takeIon(), input.takeIon()]).toEqual([true, false]);
  });
});

describe('guardTouchPlay', () => {
  it('blocks Safari zoom and selection events during active touch play outside dialogs and controls', () => {
    const root = document.documentElement;
    const arena = document.createElement('div');
    const button = document.createElement('button');
    const scene = document.createElement('div');
    scene.className = 'scene';
    const dialog = document.createElement('dialog');
    const insideDialog = document.createElement('p');
    dialog.appendChild(insideDialog);
    document.body.append(arena, button, scene, dialog);
    let clock = 1000;
    const stop = guardTouchPlay(root, document, () => clock);
    const fire = (target: EventTarget, type: string, touchesLength = 0): boolean => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      if (touchesLength > 0) Object.defineProperty(event, 'touches', { value: { length: touchesLength } });
      target.dispatchEvent(event);
      return event.defaultPrevented;
    };

    try {
      delete root.dataset['play'];
      expect(fire(arena, 'gesturestart')).toBe(false);
      expect(fire(arena, 'touchmove')).toBe(false);

      root.dataset['play'] = 'touch';
      expect(fire(arena, 'gesturestart')).toBe(true);
      expect(fire(arena, 'gesturechange')).toBe(true);
      expect(fire(arena, 'touchmove')).toBe(true);
      expect(fire(arena, 'selectstart')).toBe(true);
      expect(fire(arena, 'contextmenu')).toBe(true);

      // Single tap passes through so click listeners still fire; rapid double-tap is blocked.
      expect(fire(arena, 'touchend')).toBe(false);
      clock += 200;
      expect(fire(arena, 'touchend')).toBe(true);
      clock += 350;
      expect(fire(arena, 'touchend')).toBe(false);
      // Lifting one finger while another remains down is blocked immediately.
      clock += 500;
      expect(fire(arena, 'touchend', 1)).toBe(true);

      // Rapid taps on buttons, the cutscene skip overlay, and inside dialogs are never blocked.
      clock += 50;
      expect(fire(button, 'touchend')).toBe(false);
      clock += 50;
      expect(fire(scene, 'touchend')).toBe(false);
      clock += 50;
      expect(fire(insideDialog, 'touchend')).toBe(false);

      // Open dialogs stay scrollable and selectable.
      expect(fire(insideDialog, 'touchmove')).toBe(false);
      expect(fire(insideDialog, 'selectstart')).toBe(false);
      expect(fire(insideDialog, 'gesturestart')).toBe(false);
    } finally {
      stop();
      delete root.dataset['play'];
      arena.remove();
      button.remove();
      scene.remove();
      dialog.remove();
    }
  });
});
