/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RetryWait } from '../../js/modules/core/retry-wait.ts';
import { retryImages } from '../../js/modules/ui/image-retry.ts';
import { logRecords } from '../setup.ts';

/** A page of its own for each test: the watch stays on the page it was put on. */
let page: Document;

/** A picture on the page that counts how often it is asked for. */
function picture(state: { complete: boolean; naturalWidth: number }): { image: HTMLImageElement; asked: () => number } {
  const image = page.createElement('img');
  let src = 'https://game.test/icon.webp';
  let asked = 0;
  Object.defineProperties(image, {
    complete: { value: state.complete },
    naturalWidth: { value: state.naturalWidth },
    src: {
      get: () => src,
      set: (value: string) => {
        src = value;
        asked += 1;
      },
    },
  });
  page.body.append(image);
  return { image, asked: () => asked };
}

beforeEach(() => {
  vi.useFakeTimers();
  page = document.implementation.createHTMLDocument('game');
});

afterEach(() => {
  vi.useRealTimers();
});

describe('pictures of the page', () => {
  it('are asked for again after a wait that grows with each failure', () => {
    const { image, asked } = picture({ complete: false, naturalWidth: 0 });
    retryImages(page, new RetryWait(() => Date.now()));
    expect(asked()).toBe(0);
    image.dispatchEvent(new Event('error'));
    vi.advanceTimersByTime(249);
    expect(asked()).toBe(0);
    vi.advanceTimersByTime(1);
    expect(asked()).toBe(1);
    image.dispatchEvent(new Event('error'));
    vi.advanceTimersByTime(499);
    expect(asked()).toBe(1);
    vi.advanceTimersByTime(1);
    expect(asked()).toBe(2);
    // Loaded: the next failure waits the short time again.
    image.dispatchEvent(new Event('load'));
    image.dispatchEvent(new Event('error'));
    vi.advanceTimersByTime(250);
    expect(asked()).toBe(3);
    expect(logRecords.filter((r) => r.event === 'page.imageFailed')).toHaveLength(3);
  });

  it('that failed before the watch began are asked for too, and good ones are not', () => {
    const broken = picture({ complete: true, naturalWidth: 0 });
    const good = picture({ complete: true, naturalWidth: 24 });
    retryImages(page, new RetryWait(() => Date.now()));
    vi.advanceTimersByTime(250);
    expect([broken.asked(), good.asked()]).toEqual([1, 0]);
  });

  it('that share a file wait together, not longer for each other', () => {
    const pair = [picture({ complete: false, naturalWidth: 0 }), picture({ complete: false, naturalWidth: 0 })];
    retryImages(page, new RetryWait(() => Date.now()));
    for (const { image } of pair) image.dispatchEvent(new Event('error'));
    vi.advanceTimersByTime(250);
    expect(pair.map((p) => p.asked())).toEqual([1, 1]);
  });

  it('that changed or left the page meanwhile are left alone', () => {
    const changed = picture({ complete: false, naturalWidth: 0 });
    const gone = picture({ complete: false, naturalWidth: 0 });
    retryImages(page, new RetryWait(() => Date.now()));
    changed.image.dispatchEvent(new Event('error'));
    gone.image.dispatchEvent(new Event('error'));
    changed.image.src = 'https://game.test/other.webp';
    gone.image.remove();
    vi.advanceTimersByTime(60_000);
    expect([changed.asked(), gone.asked()]).toEqual([1, 0]);
  });
});
