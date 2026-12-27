import { afterEach, describe, expect, it, vi } from 'vitest';
import musicJson from '../../data/music.json' with { type: 'json' };
import { pulseCoefficients, type NoteSink, type VoiceHandle } from '../../js/modules/audio/music/chip-voices.ts';
import { MusicPlayer } from '../../js/modules/audio/music/music-player.ts';
import { expandBar, expandPart, midiToHz, NotationError, parseNote } from '../../js/modules/audio/music/notation.ts';
import { compileScore, eventsAt, gameScore, type CompiledVariant } from '../../js/modules/audio/music/score.ts';
import { ConfigError } from '../../js/modules/config/game-config.ts';
import { BOSS_IDS, MUSIC_IDS, type MusicId } from '../../js/modules/config/schemas.ts';

afterEach(() => {
  vi.useRealTimers();
});

const score = gameScore();
const partsOf = (v: CompiledVariant): Set<string> => new Set(v.steps.flat().map((e) => e.part));
const instrumentsOf = (v: CompiledVariant): Set<string> =>
  new Set(v.steps.flat().map((e) => JSON.stringify(e.instrument)));

describe('notation', () => {
  it('parses note names to MIDI numbers', () => {
    expect(parseNote('A4')).toBe(69);
    expect(parseNote('C4')).toBe(60);
    expect(parseNote('G#5')).toBe(80);
    expect(parseNote('Bb3')).toBe(58);
    expect(midiToHz(69)).toBe(440);
    expect(midiToHz(81)).toBeCloseTo(880);
    expect(() => parseNote('H2')).toThrow(NotationError);
  });

  it('repeats short bars and short bar lists', () => {
    expect(expandBar('x . . .', 16).filter((t) => t.kind === 'hit')).toHaveLength(4);
    expect(() => expandBar('x . .', 16)).toThrow(NotationError);
    expect(expandPart(['x', '.'], 8, 4)).toHaveLength(32);
    expect(() => expandPart(['x', '.', '.'], 8, 4)).toThrow(NotationError);
  });
});

describe('game score', () => {
  it('compiles every variant to a sixteen-bar, 256-step loop', () => {
    expect(Object.keys(score).sort()).toEqual([...MUSIC_IDS].sort());
    for (const id of MUSIC_IDS) {
      expect(score[id].loopSteps).toBe(256);
      for (let layer = 0; layer < score[id].layerCount; layer++) {
        expect(score[id].steps.flat().some((e) => e.layer === layer), `${id} layer ${String(layer)}`).toBe(true);
      }
    }
  });

  it('makes each boss faster than the one before, with three intensity layers', () => {
    const bosses = BOSS_IDS.map((b) => score[`boss.${b}`]);
    for (let i = 1; i < bosses.length; i++) {
      expect(bosses[i]?.bpm).toBeGreaterThan(bosses[i - 1]?.bpm ?? Infinity);
    }
    expect(bosses[0]?.bpm).toBeGreaterThan(score.level.bpm);
    for (const boss of bosses) expect(boss.layerCount).toBe(3);
  });

  it('gives every boss a signature sound no other variant uses', () => {
    for (const b of BOSS_IDS) {
      const own = instrumentsOf(score[`boss.${b}`]);
      const others = MUSIC_IDS.filter((id) => id !== `boss.${b}`).flatMap((id) => [...instrumentsOf(score[id])]);
      expect([...own].some((inst) => !others.includes(inst)), b).toBe(true);
    }
  });

  it('keeps the theme in every variant and varies it for Endless', () => {
    for (const id of MUSIC_IDS) {
      const parts = partsOf(score[id]);
      expect(parts.has('vox') || parts.has('voxEndless'), id).toBe(true);
    }
    const endless = score.endless;
    expect(endless.bpm).not.toBe(score.level.bpm);
    expect(partsOf(endless).has('voxEndless')).toBe(true);
    expect(partsOf(endless).has('bleep')).toBe(true);
    expect(partsOf(endless).has('bassEndless')).toBe(true);
    // Transposed up a fourth: the opening A4 of the theme becomes D5.
    const first = eventsAt(endless, 0, 0).find((e) => e.part === 'voxEndless');
    expect(first?.hz).toBeCloseTo(midiToHz(parseNote('D5')));
    expect(first?.steps).toBe(2);
    // The second half of the melody differs from the level theme.
    const melody = (v: CompiledVariant, part: string): string =>
      v.steps.slice(128).map((events) => events.filter((e) => e.part === part).map((e) => e.steps).join()).join('|');
    expect(melody(endless, 'voxEndless')).not.toBe(melody(score.level, 'vox'));
  });

  it('adds layers only as intensity rises', () => {
    const boss = score['boss.meteorCommander'];
    const count = (intensity: number): number =>
      Array.from({ length: boss.loopSteps }, (_, s) => eventsAt(boss, s, intensity).length).reduce((a, b) => a + b, 0);
    expect(count(0)).toBeLessThan(count(1));
    expect(count(1)).toBeLessThan(count(2));
    expect(eventsAt(boss, -1, 0)).toEqual(eventsAt(boss, boss.loopSteps - 1, 0));
  });

  it('plays drums unpitched and notes at their transposed pitch', () => {
    const kick = eventsAt(score.level, 0, 0).find((e) => e.part === 'kick');
    expect(kick?.hz).toBe(55);
    const hat = eventsAt(score.level, 2, 0).find((e) => e.part === 'hat');
    expect(hat?.hz).toBeNull();
    expect(hat?.velocity).toBe(0.7);
  });
});

describe('score validation', () => {
  const clone = (): typeof musicJson => structuredClone(musicJson);

  const issues = (raw: unknown): readonly string[] => {
    try {
      compileScore(raw);
    } catch (error) {
      if (error instanceof ConfigError) return error.issues;
      throw error;
    }
    return [];
  };

  it('accepts the shipped file', () => {
    expect(issues(musicJson)).toEqual([]);
  });

  it('reports schema errors', () => {
    const bad = clone();
    bad.variants.level.bpm = 10;
    expect(issues(bad).join()).toContain('variants.level.bpm');
  });

  it('reports unknown parts, unknown instruments and unused overrides', () => {
    const bad = clone();
    bad.variants.level.layers[0]?.push('nope');
    bad.parts.vox.instrument = 'missing';
    (bad.variants.victory.instruments as Record<string, string>)['bleep'] = 'vox';
    const found = issues(bad).join('\n');
    expect(found).toContain('unknown part nope');
    expect(found).toContain('unknown instrument missing');
    expect(found).toContain('override for unused part bleep');
  });

  it('reports notes on drums, hits on pitched parts and bad bar lengths', () => {
    const bad = clone();
    bad.parts.kick.bars = ['A4 . . .'];
    bad.parts.seqBass.bars = ['x . x .'];
    bad.parts.snare.bars = ['x . .'];
    const found = issues(bad).join('\n');
    expect(found).toContain('notes on an unpitched');
    expect(found).toContain('hits on a pitched');
    expect(found).toContain('does not divide');
  });
});

describe('pulse waves', () => {
  it('builds a square wave at 50 percent duty', () => {
    const { real, imag } = pulseCoefficients(0.5, 5);
    expect(Math.abs(real[1] ?? 1)).toBeLessThan(1e-9);
    expect(imag[1]).toBeCloseTo(2 / Math.PI);
    expect(imag[2]).toBeCloseTo(0);
  });
});

class RecordingSink implements NoteSink {
  readonly notes: { at: number; hz: number | null; gate: number }[] = [];
  cuts = 0;
  play(_inst: unknown, hz: number | null, at: number, gate: number): VoiceHandle {
    this.notes.push({ at, hz, gate });
    return {
      cut: () => {
        this.cuts += 1;
      },
    };
  }
}

describe('music player', () => {
  function setup(): { clock: { currentTime: number }; sink: RecordingSink; player: MusicPlayer; advance: (s: number) => void } {
    vi.useFakeTimers();
    const clock = { currentTime: 0 };
    const sink = new RecordingSink();
    const player = new MusicPlayer(clock, sink, score);
    const advance = (seconds: number): void => {
      for (let t = 0; t < seconds; t += 0.025) {
        clock.currentTime += 0.025;
        vi.advanceTimersByTime(25);
      }
    };
    return { clock, sink, player, advance };
  }

  it('loops the theme endlessly with no gap at the loop boundary', () => {
    const { sink, player, advance } = setup();
    player.play('level');
    const loop = score.level.loopSteps * score.level.stepSeconds;
    advance(loop * 3.5);
    const kicks = sink.notes.filter((n) => n.hz === 55).map((n) => n.at);
    const beat = score.level.stepSeconds * 4;
    expect(kicks.length).toBeGreaterThan(Math.floor((loop * 3.4) / beat));
    for (let i = 1; i < kicks.length; i++) expect((kicks[i] ?? 0) - (kicks[i - 1] ?? 0)).toBeCloseTo(beat, 6);
    expect(player.playing).toBe('level');
  });

  it('schedules notes ahead of the clock, in order and on the step grid', () => {
    const { clock, sink, player, advance } = setup();
    player.play('level');
    advance(2);
    expect(sink.notes.length).toBeGreaterThan(20);
    const step = score.level.stepSeconds;
    for (const n of sink.notes) {
      expect(n.at).toBeGreaterThanOrEqual(0.05 - 1e-9);
      expect(n.at).toBeLessThan(clock.currentTime + 0.2);
      const steps = (n.at - 0.05) / step;
      expect(Math.abs(steps - Math.round(steps))).toBeLessThan(1e-6);
    }
  });

  it('switches variants, resets intensity and cuts what was playing', () => {
    const { sink, player, advance } = setup();
    player.play('boss.cosmicHorror');
    player.play('boss.cosmicHorror');
    player.setIntensity(5);
    expect(player.intensity).toBe(2);
    advance(1);
    player.play('level');
    expect(player.playing).toBe('level');
    expect(player.intensity).toBe(0);
    expect(sink.cuts).toBeGreaterThan(0);
    player.setIntensity(2);
    expect(player.intensity).toBe(0);
  });

  it('plays the last piece on under the next one for the length of the crossfade', () => {
    vi.useFakeTimers();
    const clock = { currentTime: 10 };
    const cuts: number[] = [];
    const starts: number[] = [];
    const sink = {
      play: (_i: unknown, _hz: unknown, at: number) => {
        starts.push(at);
        return { cut: (when: number) => cuts.push(when) };
      },
    };
    const heard: number[] = [];
    const crossfade = { seconds: 0.4, change: () => heard.push(starts.length) };
    const player = new MusicPlayer(clock, sink, score, crossfade);
    player.play('level');
    // The first piece has nothing to fade from.
    expect(heard).toEqual([]);
    player.play('boss.theMachine');
    const last = starts.slice(0, heard[0]);
    expect(Math.max(...last)).toBeGreaterThan(10.2);
    expect(Math.max(...last)).toBeLessThan(10.4);
    expect(new Set(cuts)).toEqual(new Set([10.4]));
    expect(starts[last.length]).toBeCloseTo(10.05);
    const before = starts.length;
    player.play(null);
    expect(starts).toHaveLength(before);
    expect(heard).toHaveLength(2);
  });

  it('stops', () => {
    const { sink, player, advance } = setup();
    player.play('endless');
    advance(1);
    expect(sink.notes.length).toBeGreaterThan(0);
    player.dispose();
    const stopped = sink.notes.length;
    advance(1);
    expect(sink.notes.length).toBe(stopped);
    expect(player.playing).toBeNull();
  });

  it('resyncs instead of bursting after the clock jumps ahead', () => {
    const { clock, sink, player, advance } = setup();
    player.play('level');
    advance(0.5);
    const before = sink.notes.length;
    clock.currentTime += 30;
    vi.advanceTimersByTime(25);
    expect(sink.notes.length - before).toBeLessThan(40);
    expect(sink.notes.at(-1)?.at).toBeGreaterThan(clock.currentTime);
  });

  it('plays every variant without errors', () => {
    const { sink, player, advance } = setup();
    for (const id of MUSIC_IDS satisfies readonly MusicId[]) {
      player.play(id);
      player.setIntensity(2);
      advance(0.5);
    }
    expect(sink.notes.length).toBeGreaterThan(MUSIC_IDS.length * 5);
  });
});
