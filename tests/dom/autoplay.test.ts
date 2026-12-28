/**
 * @vitest-environment jsdom
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { soundAllowed } from '../../js/modules/audio/autoplay.ts';
import { logRecords } from '../setup.ts';

const NO_PRESS = { hasBeenActive: false };

afterEach(() => {
  vi.restoreAllMocks();
});

describe('soundAllowed', () => {
  it('asks nothing after a press', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play');
    expect(await soundAllowed({ hasBeenActive: true })).toBe(true);
    expect(play).not.toHaveBeenCalled();
  });

  it('is true where a sound may play, and stops it', async () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    expect(await soundAllowed(NO_PRESS)).toBe(true);
    expect(pause).toHaveBeenCalledOnce();
  });

  it('is false where the browser refuses, and logs only what it did not expect', async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValue(new DOMException('no', 'NotAllowedError'));
    expect(await soundAllowed(NO_PRESS)).toBe(false);
    expect(logRecords).toEqual([]);
    play.mockRejectedValue(new DOMException('no', 'NotSupportedError'));
    expect(await soundAllowed(NO_PRESS)).toBe(false);
    expect(logRecords.map((record) => record.event)).toEqual(['audio.autoplayUnknown']);
  });
});
