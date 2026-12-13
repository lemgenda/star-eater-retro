/**
 * @vitest-environment jsdom
 */
import { describe, expect, it, vi } from 'vitest';
import { LandscapePlay, type QueryWatch, type ScreenPort } from '../../js/modules/app/landscape-play.ts';

class Query implements QueryWatch {
  matches: boolean;
  readonly #listeners: (() => void)[] = [];

  constructor(matches: boolean) {
    this.matches = matches;
  }

  addEventListener(_type: 'change', listener: () => void): void {
    this.#listeners.push(listener);
  }

  set(matches: boolean): void {
    this.matches = matches;
    for (const listener of this.#listeners) listener();
  }
}

function fakeScreen(overrides: Partial<ScreenPort> = {}): ScreenPort & { calls: string[] } {
  const calls: string[] = [];
  let full = false;
  return {
    calls,
    isFullscreen: () => full,
    enterFullscreen: () => {
      calls.push('fullscreen');
      full = true;
      return Promise.resolve();
    },
    exitFullscreen: () => {
      calls.push('exit');
      full = false;
      return Promise.resolve();
    },
    lockLandscape: () => {
      calls.push('lock');
      return Promise.resolve();
    },
    unlockOrientation: () => {
      calls.push('unlock');
    },
    ...overrides,
  };
}

function setup(o: { touch?: boolean; lock?: boolean; screen?: ScreenPort } = {}) {
  const root = document.createElement('html');
  const screen = o.screen ?? fakeScreen();
  const portrait = new Query(false);
  const pause = vi.fn();
  const play = new LandscapePlay({
    root,
    screen,
    touch: new Query(o.touch ?? true),
    portrait,
    lockEnabled: () => o.lock ?? true,
    pause,
  });
  return { root, screen, portrait, pause, play };
}

describe('LandscapePlay', () => {
  it('on a touch screen goes fullscreen, locks landscape and marks the page', async () => {
    const { root, screen, play } = setup();
    await play.enter();
    expect(root.dataset['play']).toBe('touch');
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual(['fullscreen', 'lock']);
  });

  it('leaves the page alone on a mouse and keyboard screen', async () => {
    const { root, screen, play } = setup({ touch: false });
    await play.enter();
    expect(root.dataset['play']).toBeUndefined();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual([]);
  });

  it('keeps the touch layout but never locks when the setting is off (WCAG 1.3.4)', async () => {
    const { root, screen, play } = setup({ lock: false });
    await play.enter();
    expect(root.dataset['play']).toBe('touch');
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual([]);
  });

  it('plays on when the browser refuses the lock, as iOS Safari does', async () => {
    const refusing = fakeScreen({ lockLandscape: () => Promise.reject(new DOMException('no', 'NotSupportedError')) });
    const { root, play } = setup({ screen: refusing });
    await expect(play.enter()).resolves.toBeUndefined();
    expect(root.dataset['play']).toBe('touch');
  });

  it('rethrows errors that are not a browser refusal', async () => {
    const broken = fakeScreen({ enterFullscreen: () => Promise.reject(new RangeError('bug')) });
    await expect(setup({ screen: broken }).play.enter()).rejects.toThrow(RangeError);
  });

  it('pauses when the device turns upright mid-run, and only then', async () => {
    const { portrait, pause, play } = setup();
    portrait.set(true);
    expect(pause).not.toHaveBeenCalled();
    portrait.set(false);
    await play.enter();
    portrait.set(true);
    expect(pause).toHaveBeenCalledOnce();
  });

  it('gives the page and the screen back at the title', async () => {
    const { root, screen, play } = setup();
    await play.enter();
    await play.leave();
    expect(root.dataset['play']).toBeUndefined();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toEqual(['fullscreen', 'lock', 'unlock', 'exit']);
    await play.leave();
    expect((screen as ReturnType<typeof fakeScreen>).calls).toHaveLength(4);
  });
});
