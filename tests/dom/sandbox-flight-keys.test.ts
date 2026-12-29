/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectFlightKeys, flightKeyButtons } from '../../sandbox/flight-keys.ts';

let log: string[];

function key(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('button')].find((b) => b.textContent.includes(label));
  if (found === undefined) throw new Error(`No key ${label}`);
  // jsdom has no pointer capture.
  found.setPointerCapture = vi.fn<(id: number) => void>();
  return found;
}

beforeEach(() => {
  vi.useFakeTimers();
  document.body.replaceChildren();
  log = [];
  flightKeyButtons(document.body, { press: (code) => log.push(`down ${code}`), release: (code) => log.push(`up ${code}`) });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('the key buttons of the sandbox', () => {
  it('hold their key for as long as they are pressed', () => {
    const thrust = key('Thrust');
    thrust.dispatchEvent(new Event('pointerdown', { cancelable: true }));
    vi.advanceTimersByTime(5000);
    expect(log).toEqual(['down KeyW']);
    thrust.dispatchEvent(new Event('lostpointercapture'));
    // The click that follows a press is not a second one.
    thrust.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    expect(log).toEqual(['down KeyW', 'up KeyW']);
  });

  it('press their key briefly from the keyboard', () => {
    key('Beam').click();
    vi.runAllTimers();
    expect(log).toEqual(['down AltLeft', 'up AltLeft']);
  });
});

describe('the keyboard of the sandbox', () => {
  let stop = new AbortController();
  const control = (html: string): HTMLElement => {
    document.body.innerHTML = html;
    const made = document.body.firstElementChild;
    if (!(made instanceof HTMLElement)) throw new Error('No control');
    return made;
  };
  const down = (target: EventTarget, code: string): boolean =>
    target.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }));

  beforeEach(() => {
    stop = new AbortController();
    connectFlightKeys(window, { press: (code) => log.push(`down ${code}`), release: (code) => log.push(`up ${code}`) }, stop.signal);
  });

  afterEach(() => {
    stop.abort();
  });

  it('flies the ship and keeps the page from scrolling', () => {
    expect(down(document.body, 'ArrowUp')).toBe(false);
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ArrowUp' }));
    expect(log).toEqual(['down ArrowUp', 'up ArrowUp']);
  });

  it.each([
    ['a slider', '<input type="range">', 'ArrowRight', 'KeyW'],
    ['a box to tick', '<input type="checkbox">', 'Space', 'KeyW'],
    ['a button', '<button type="button"></button>', 'Enter', 'KeyW'],
  ])('leaves %s the keys that work it, and flies with the others', (_name, html, own, other) => {
    const focused = control(html);
    expect(down(focused, own)).toBe(true);
    expect(log).toEqual([]);
    down(focused, other);
    expect(log).toEqual([`down ${other}`]);
  });

  it('leaves a list every key: letters choose in it', () => {
    down(control('<select><option>White</option></select>'), 'KeyW');
    expect(log).toEqual([]);
  });

  it('lets go of every held key when the window loses the keyboard', () => {
    down(document.body, 'KeyW');
    down(document.body, 'AltLeft');
    window.dispatchEvent(new Event('blur'));
    expect(log).toEqual(['down KeyW', 'down AltLeft', 'up KeyW', 'up AltLeft']);
  });
});
