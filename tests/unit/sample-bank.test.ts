import { describe, expect, it } from 'vitest';
import { gameSounds, SampleBank } from '../../js/modules/audio/sfx/sample-bank.ts';

describe('SampleBank', () => {
  it('limits concurrent recording downloads while loading every sample', async () => {
    const sounds = gameSounds();
    const context = {
      decodeAudioData: async () => ({} as unknown) as AudioBuffer,
    } as unknown as BaseAudioContext;
    const bank = new SampleBank(context, sounds);
    let active = 0;
    let maximumActive = 0;
    const fetcher = async (): Promise<ArrayBuffer> => {
      active += 1;
      maximumActive = Math.max(maximumActive, active);
      await new Promise((resolve) => setTimeout(resolve, 0));
      active -= 1;
      return new ArrayBuffer(8);
    };
    const expected = new Set([...Object.values(sounds.samples).map((sample) => sample.file), sounds.thrust.file]).size;

    const loaded = await bank.load('opus', fetcher, (name) => `/${name}.opus`);

    expect(loaded).toBe(expected);
    expect(maximumActive).toBe(4);
  });
});
