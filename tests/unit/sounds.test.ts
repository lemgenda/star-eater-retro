import { describe, expect, it } from 'vitest';
import soundsJson from '../../data/sounds.json' with { type: 'json' };
import { ConfigError } from '../../js/modules/config/game-config.ts';
import { SOUND_IDS } from '../../js/modules/config/schemas.ts';
import { PATCHES } from '../../js/modules/audio/sfx/patches.ts';
import { compileSounds, gameSounds, pickExtension, SampleBank } from '../../js/modules/audio/sfx/sample-bank.ts';
import { logRecords } from '../setup.ts';

const clone = (): typeof soundsJson => structuredClone(soundsJson);

describe('sound map', () => {
  it('validates and finds every recording in every format of the ladder', () => {
    const sounds = gameSounds();
    expect(sounds.ladder.map((f) => f.ext)).toEqual(['opus', 'm4a', 'mp3']);
    expect(Object.keys(sounds.samples).length).toBe(24);
    expect(gameSounds()).toBe(sounds);
  });

  it('has a synthesised patch for every sound, recorded or not', () => {
    for (const id of SOUND_IDS) expect(PATCHES[id].length).toBeGreaterThan(0);
  });

  it('rejects bad entries and missing files', () => {
    const bad = clone() as Record<string, unknown>;
    bad['fadeOut'] = -1;
    expect(() => compileSounds(bad)).toThrow(ConfigError);
    const unknown = clone() as { samples: Record<string, unknown> };
    unknown.samples['not-a-sound'] = { file: 'enemy-die', gain: 1 };
    expect(() => compileSounds(unknown)).toThrow(ConfigError);
    try {
      compileSounds(clone(), (name, ext) => (name === 'boss-hit' && ext === 'm4a' ? undefined : 'url'));
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as ConfigError).issues).toEqual(['missing file boss-hit.m4a']);
    }
  });

  it('picks the first playable format', () => {
    const sounds = gameSounds();
    expect(pickExtension(sounds, () => true)).toBe('opus');
    expect(pickExtension(sounds, (m) => m.startsWith('audio/mp4'))).toBe('m4a');
    expect(pickExtension(sounds, () => false)).toBeNull();
  });
});

describe('SampleBank', () => {
  const ctx = {
    decodeAudioData: (bytes: ArrayBuffer): Promise<AudioBuffer> =>
      bytes.byteLength === 0 ? Promise.reject(new DOMException('bad data', 'EncodingError')) : Promise.resolve({ duration: 1 } as AudioBuffer),
  } as unknown as BaseAudioContext;

  it('decodes each file once, reports failures and serves buffers by sound id', async () => {
    const bank = new SampleBank(ctx, gameSounds());
    expect(bank.sample('enemy-die')).toBeNull();
    expect(bank.sample('enemy-spawn')).toBeNull();
    const fetched: string[] = [];
    const loaded = await bank.load(
      'opus',
      (url) => {
        fetched.push(url);
        return Promise.resolve(new ArrayBuffer(url === 'ui-click.opus' ? 0 : 4));
      },
      (name, ext) => (name === 'boss-hit' ? undefined : `${name}.${ext}`),
    );
    expect(fetched).toHaveLength(24);
    expect(loaded).toBe(23);
    expect(logRecords.filter((r) => r.event === 'audio.sampleFailed').map((r) => r.context['file'])).toEqual(['boss-hit', 'ui-click']);
    expect(bank.sample('enemy-die')).toMatchObject({ gain: 0.21, maxVoices: 4 });
    expect(bank.sample('player-die')).toMatchObject({ maxSeconds: 4, maxVoices: 1 });
    expect(bank.sample('boss-hit')).toBeNull();
    expect(bank.buffer('player-thrust')).not.toBeNull();
  });
});
