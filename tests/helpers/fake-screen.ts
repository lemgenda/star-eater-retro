/** A screen that goes fullscreen and turns at once, and records what was asked of it. */
import type { ScreenPort } from '../../js/modules/app/landscape-play.ts';

export function fakeScreen(overrides: Partial<ScreenPort> = {}): ScreenPort & { calls: string[] } {
  const calls: string[] = [];
  let full = false;
  return {
    calls,
    canFill: () => true,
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
    canLock: () => true,
    lockLandscape: () => {
      calls.push('landscape');
      return Promise.resolve();
    },
    unlockOrientation: () => {
      calls.push('unlock');
    },
    isInstalled: () => false,
    allowAnyDirection: () => {
      calls.push('any');
      return Promise.resolve();
    },
    ...overrides,
  };
}
