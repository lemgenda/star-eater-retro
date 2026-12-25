import { describe, expect, it } from 'vitest';
import { LandscapeDialog } from '../../js/modules/app/landscape-dialog.ts';
import { fakeScreen } from '../helpers/fake-screen.ts';

const setup = (o: { touch?: boolean; lock?: boolean; screen?: ReturnType<typeof fakeScreen> } = {}) => {
  const screen = o.screen ?? fakeScreen();
  const turn = new LandscapeDialog({ screen, touch: { matches: o.touch ?? true }, lockEnabled: () => o.lock ?? true });
  return { screen, turn };
};

describe('LandscapeDialog', () => {
  it('turns a touch screen while the dialog is open and gives the screen back after', async () => {
    const { screen, turn } = setup();
    await turn.open();
    expect(screen.calls).toEqual(['fullscreen', 'landscape']);
    await turn.close();
    expect(screen.calls).toEqual(['fullscreen', 'landscape', 'unlock', 'exit']);
  });

  it('leaves a page in fullscreen that was there before', async () => {
    const screen = fakeScreen();
    await screen.enterFullscreen();
    const { turn } = setup({ screen });
    await turn.open();
    await turn.close();
    expect(screen.calls).toEqual(['fullscreen', 'landscape', 'unlock']);
    expect(screen.isFullscreen()).toBe(true);
  });

  it('does nothing with a mouse or with the setting off', async () => {
    for (const o of [{ touch: false }, { lock: false }]) {
      const { screen, turn } = setup(o);
      await turn.open();
      await turn.close();
      expect(screen.calls).toEqual([]);
    }
  });

  it('goes on without a lock the browser refuses, and passes other failures on', async () => {
    const refused = setup({ screen: fakeScreen({ enterFullscreen: () => Promise.reject(new TypeError('refused')) }) });
    await refused.turn.open();
    await refused.turn.close();
    expect(refused.screen.calls).toEqual(['unlock']);
    const broken = setup({ screen: fakeScreen({ enterFullscreen: () => Promise.reject(new Error('broken')) }) });
    await expect(broken.turn.open()).rejects.toThrow('broken');
  });

  it('turns back when the dialog closes before the screen has turned', async () => {
    const { screen, turn } = setup();
    const opening = turn.open();
    await turn.close();
    await opening;
    expect(screen.isFullscreen()).toBe(false);
  });
});
