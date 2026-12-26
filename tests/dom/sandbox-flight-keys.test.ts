/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flightKeyButtons } from '../../sandbox/flight-keys.ts';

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
