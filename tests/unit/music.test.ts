import { afterEach, describe, expect, it, vi } from 'vitest';
import musicJson from '../../data/music.json' with { type: 'json' };
import { pulseCoefficients, type NoteSink, type VoiceHandle } from '../../js/modules/audio/music/chip-voices.ts';
import { MusicPlayer } from '../../js/modules/audio/music/music-player.ts';
import { expandBar, expandPart, midiToHz, NotationError, parseNote } from '../../js/modules/audio/music/notation.ts';
import { compileScore, eventsAt, gameScore, type CompiledVariant } from '../../js/modules/audio/music/score.ts';
import { ConfigError } from '../../js/modules/config/game-config.ts';
import { BOSS_IDS, MUSIC_IDS, type InstrumentDef, type MusicId } from '../../js/modules/config/schemas.ts';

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
  it('compiles every variant to a 32-bar, 512-step loop', () => {
    expect(Object.keys(score).sort()).toEqual([...MUSIC_IDS].sort());
    for (const id of MUSIC_IDS) {
      expect(score[id].loopSteps).toBe(512);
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

  it('plays the new melody in every theme with one, and the old one only after a run', () => {
    const melodies = ['theme', 'themeFull', 'themeSlow', 'themeDrive'];
    const withMelody = MUSIC_IDS.filter((id) => melodies.some((part) => partsOf(score[id]).has(part)));
    expect(MUSIC_IDS.filter((id) => !withMelody.includes(id))).toEqual(['victory', 'gameOver', 'boss.cosmicHorror']);
    expect(MUSIC_IDS.filter((id) => partsOf(score[id]).has('vox') || partsOf(score[id]).has('calmVox'))).toEqual(['victory', 'gameOver']);
  });

  it('plays Survival faster than the levels, and the pause slowest of the techno', () => {
    expect(score.endless.bpm).toBeGreaterThan(score.level.bpm);
    expect(score.level.bpm).toBeGreaterThan(score.main.bpm);
    expect(score.main.bpm).toBeGreaterThan(score.slow.bpm);
    // Transposed up a minor third: the opening E5 of the melody becomes G5.
    const first = eventsAt(score.endless, 0, 1).find((e) => e.part === 'themeFull');
    expect(first?.hz).toBeCloseTo(midiToHz(parseNote('G5')));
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
    expect(kick?.hz).toBe(48);
    const hat = eventsAt(score.level, 2, 0).find((e) => e.part === 'openHat');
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
    bad.parts.theme.instrument = 'missing';
    (bad.variants.victory.instruments as Record<string, string>)['bleep'] = 'vox';
    const found = issues(bad).join('\n');
    expect(found).toContain('unknown part nope');
    expect(found).toContain('unknown instrument missing');
    expect(found).toContain('override for unused part bleep');
  });

  it('reports notes on drums, hits on pitched parts and bad bar lengths', () => {
    const bad = clone();
    bad.parts.kick.bars = ['A4 . . .'];
    bad.parts.bass.bars = ['x . x .'];
    bad.parts.roll.bars = ['x . .'];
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
  readonly notes: { inst: InstrumentDef; at: number; hz: number | null; gate: number }[] = [];
  cuts = 0;
  play(inst: InstrumentDef, hz: number | null, at: number, gate: number): VoiceHandle {
    this.notes.push({ inst, at, hz, gate });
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
    // Every round starts all its notes at the same moments as the first one.
    const round = (n: number): number[] => {
      const from = 0.05 + n * loop - 1e-6;
      return sink.notes.filter((note) => note.at >= from && note.at < from + loop).map((note) => note.at - n * loop);
    };
    const first = round(0);
    expect(first.length).toBeGreaterThan(300);
    for (const n of [1, 2]) {
      const again = round(n);
      expect(again).toHaveLength(first.length);
      again.forEach((at, i) => {
        expect(at).toBeCloseTo(first[i] ?? Infinity, 6);
      });
    }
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
    player.setIntensity(5);
    expect(player.intensity).toBe(2);
    advance(1);
    player.play('level');
    expect(player.intensity).toBe(0);
    advance(1);
    expect(player.playing).toBe('level');
    expect(sink.cuts).toBeGreaterThan(0);
    // One layer only.
    player.play('main');
    player.setIntensity(2);
    expect(player.intensity).toBe(0);
  });

  it('lets new layers in at the next bar', () => {
    const { sink, player, advance } = setup();
    const bar = score.level.barSteps * score.level.stepSeconds;
    const notes = score.level.steps.flat();
    const base = new Set(notes.filter((e) => e.layer === 0).map((e) => e.instrument));
    const added = new Set(notes.map((e) => e.instrument).filter((inst) => !base.has(inst)));
    player.play('level');
    advance(bar * 1.4);
    const before = sink.notes.length;
    player.setIntensity(2);
    advance(bar * 2);
    const late = sink.notes.slice(before).filter((n) => added.has(n.inst));
    expect(late.length).toBeGreaterThan(0);
    expect(Math.min(...late.map((n) => n.at))).toBeGreaterThanOrEqual(0.05 + bar * 2 - 1e-6);
  });

  /** A player whose changes are written down: when, and how many notes the piece before had. */
  function crossfading(): ReturnType<typeof setup> & { changes: { at: number | undefined; notes: number }[] } {
    const base = setup();
    const changes: { at: number | undefined; notes: number }[] = [];
    const player = new MusicPlayer(base.clock, base.sink, score, {
      seconds: 1.2,
      change: (at) => changes.push({ at, notes: base.sink.notes.length }),
    });
    return { ...base, player, changes };
  }

  it.each([
    ['level', 'boss.meteorCommander', 'beat'],
    ['main', 'level', 'beat'],
    ['level', 'main', 'beat'],
    ['boss.skullReaper', 'boss.theMachine', 'bar'],
  ] as const)('goes from %s to %s at the next %s, the first fading under the second', (from, to, at) => {
    const { sink, player, advance, changes } = crossfading();
    const { barSteps, stepSeconds } = score[from];
    const unit = (at === 'bar' ? barSteps : barSteps / 4) * stepSeconds;
    player.play(from);
    advance(unit * 4.3);
    player.play(to, { at });
    player.setIntensity(1);
    expect(player.playing).toBe(from);
    advance(unit);
    expect(player.playing).toBe(to);
    const [change] = changes;
    if (change?.at === undefined) throw new Error('expected a change');
    expect(changes).toHaveLength(1);
    expect((change.at - 0.05) / unit).toBeCloseTo(5);
    const last = Math.max(...sink.notes.slice(0, change.notes).map((n) => n.at));
    expect(last).toBeGreaterThan(change.at + 1);
    expect(last).toBeLessThan(change.at + 1.2);
    expect(sink.notes[change.notes]?.at).toBeCloseTo(change.at);
  });

  it('goes on in the bar where the piece was left, when asked to', () => {
    const { sink, player, advance, changes } = crossfading();
    const { barSteps, stepSeconds, steps } = score.level;
    const bar = barSteps * stepSeconds;
    const openings = (from: number, step: number): void => {
      const opening = (steps[step] ?? []).filter((e) => e.layer === 0).map((e) => e.instrument);
      expect(opening.length).toBeGreaterThan(0);
      expect(sink.notes.slice(from, from + opening.length).map((n) => n.inst)).toEqual(opening);
    };
    player.play('level');
    // Bar 17 opens the part without drums.
    advance(bar * 17.4);
    player.play('slow');
    advance(4);
    player.play('level', { resume: true });
    advance(2);
    expect(changes).toHaveLength(2);
    openings(changes[1]?.notes ?? 0, 17 * barSteps);
    player.play('slow');
    advance(2);
    player.play('level');
    advance(2);
    openings(changes[3]?.notes ?? 0, 0);
  });

  it('stays when the piece is asked for again before the change', () => {
    const { player, advance, changes } = crossfading();
    player.play('level');
    advance(1);
    player.play('slow');
    player.play('level');
    advance(2);
    expect(player.playing).toBe('level');
    expect(changes).toHaveLength(0);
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
