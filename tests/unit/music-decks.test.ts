import { describe, expect, it, vi } from 'vitest';
import { MusicDecks } from '../../js/modules/audio/music/music-decks.ts';

function studio() {
  const made: { gain: { value: number; setTargetAtTime: ReturnType<typeof vi.fn>; cancelScheduledValues: () => void }; connect: () => void; disconnect: ReturnType<typeof vi.fn> }[] = [];
  const ctx = {
    currentTime: 0,
    createGain: () => {
      const node = { gain: { value: 1, setTargetAtTime: vi.fn(), cancelScheduledValues: () => undefined }, connect: () => undefined, disconnect: vi.fn() };
      made.push(node);
      return node;
    },
  };
  return { ctx, made, decks: new MusicDecks(ctx as unknown as BaseAudioContext, {} as AudioNode, 0.3) };
}

describe('music decks', () => {
  it('starts the first piece at full level and keeps its deck', () => {
    const { made, decks } = studio();
    expect(decks.input).toBe(decks.input);
    expect(made).toHaveLength(1);
    expect(made[0]?.gain.value).toBe(1);
  });

  it('fades the old deck out and the new one in, and unplugs decks that have faded', () => {
    const { ctx, made, decks } = studio();
    const first = decks.input;
    ctx.currentTime = 5;
    expect(decks.change()).not.toBe(first);
    expect(made[0]?.gain.setTargetAtTime).toHaveBeenCalledWith(0, 5, 0.3 / 3);
    expect(made[1]?.gain.value).toBe(0);
    expect(made[1]?.gain.setTargetAtTime).toHaveBeenCalledWith(1, 5, 0.3 / 3);
    ctx.currentTime = 5.1;
    decks.change();
    expect(made[0]?.disconnect).not.toHaveBeenCalled();
    ctx.currentTime = 5.35;
    decks.change();
    expect(made[0]?.disconnect).toHaveBeenCalledOnce();
    expect(made[1]?.disconnect).not.toHaveBeenCalled();
  });

  it('fades at a later moment', () => {
    const { made, decks } = studio();
    decks.change();
    decks.change(2);
    expect(made[0]?.gain.setTargetAtTime).toHaveBeenCalledWith(0, 2, 0.3 / 3);
    expect(made[1]?.gain.setTargetAtTime).toHaveBeenCalledWith(1, 2, 0.3 / 3);
  });
});
