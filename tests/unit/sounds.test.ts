import { describe, expect, it, vi } from 'vitest';
import soundsJson from '../../data/sounds.json' with { type: 'json' };
import { effectSeconds, renderEffect, renderLoop, SOUND_RATE } from '../../js/modules/audio/sfx/chip-synth.ts';
import { EffectPlayer } from '../../js/modules/audio/sfx/effect-player.ts';
import { LoopPlayer } from '../../js/modules/audio/sfx/loop-player.ts';
import { compileSounds, gameSounds, SoundLibrary } from '../../js/modules/audio/sfx/sound-library.ts';
import { prepareSounds } from '../../js/modules/audio/sfx/sound-workshop.ts';
import { NO_LOOPS, shipLoops } from '../../js/modules/audio/ship-loops.ts';
import { ConfigError } from '../../js/modules/config/game-config.ts';
import { LOOP_IDS, SOUND_IDS } from '../../js/modules/config/schemas.ts';
import { soundGroups } from '../../sandbox/sound-names.ts';
import { newWorld } from '../helpers/world.ts';
import { logRecords } from '../setup.ts';

const highest = (samples: Float32Array): number => samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
const power = (samples: Float32Array): number => samples.reduce((sum, v) => sum + v * v, 0) / samples.length;

interface FakeSource {
  buffer: unknown;
  loop: boolean;
  started: number;
  stopped: number;
  ended: () => void;
}

function audio(): { ctx: BaseAudioContext; clock: { currentTime: number }; sources: FakeSource[]; targets: number[] } {
  const sources: FakeSource[] = [];
  const targets: number[] = [];
  const param = () => ({ value: 1, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(), setTargetAtTime: (v: number) => targets.push(v) });
  const clock = {
    currentTime: 0,
    createGain: () => ({ gain: param(), connect: vi.fn(), disconnect: vi.fn() }),
    createBuffer: (_: number, length: number, rate: number) => ({ duration: length / rate, copyToChannel: vi.fn() }),
    createBufferSource: () => {
      const source = {
        buffer: null, loop: false, started: 0, stopped: 0, ended: (): void => undefined,
        playbackRate: param(), connect: vi.fn(),
        addEventListener: (_: string, ended: () => void) => { source.ended = ended; },
        start: () => { source.started += 1; },
        stop: () => { source.stopped += 1; },
      };
      sources.push(source);
      return source;
    },
  };
  return { ctx: clock as unknown as BaseAudioContext, clock, sources, targets };
}

describe('sound map', () => {
  it('is checked once and rejects a missing or an unknown sound', () => {
    expect(gameSounds()).toBe(gameSounds());
    const missing = structuredClone(soundsJson) as { effects: Record<string, unknown> };
    delete missing.effects['ui-click'];
    expect(() => compileSounds(missing)).toThrow(ConfigError);
    const unknown = structuredClone(soundsJson) as { effects: Record<string, unknown> };
    unknown.effects['not-a-sound'] = unknown.effects['ui-click'];
    expect(() => compileSounds(unknown)).toThrow(ConfigError);
  });

  it('shows every sound once on the listening page', () => {
    const shown = soundGroups().flatMap((group) => group.sounds.map((sound) => sound.id));
    expect([...shown].sort()).toEqual([...SOUND_IDS, ...LOOP_IDS].sort());
  });
});

describe('the sound chip', () => {
  const { effects, loops } = gameSounds();

  it('makes every effect audible, no louder than its peak, and quiet at both ends', () => {
    for (const id of SOUND_IDS) {
      const samples = renderEffect(effects[id]);
      expect(samples.every(Number.isFinite), id).toBe(true);
      expect(highest(samples), id).toBeCloseTo(effects[id].peak, 2);
      expect(samples).toHaveLength(Math.ceil(effectSeconds(effects[id]) * SOUND_RATE));
      expect(Math.abs(samples.at(-1) ?? 1), id).toBeLessThan(0.001);
      expect(Math.abs(samples[0] ?? 1), id).toBeLessThan(0.1);
    }
  });

  it('makes the same sound every time', () => {
    expect(renderEffect(effects['enemy-die'])).toEqual(renderEffect(effects['enemy-die']));
  });

  it('gives the three explosions their size: longer and stronger from enemy to boss', () => {
    const three = (['enemy-die', 'enemy-die-big', 'boss-explode'] as const).map((id) => renderEffect(effects[id]));
    const energy = three.map((samples) => power(samples) * samples.length);
    expect(energy).toEqual([...energy].sort((a, b) => a - b));
    expect(three.map((samples) => samples.length)).toEqual(three.map((samples) => samples.length).sort((a, b) => a - b));
  });

  it('closes a loop without a jump', () => {
    for (const id of LOOP_IDS) {
      const samples = renderLoop(loops[id]);
      const steps = samples.slice(1).map((v, i) => Math.abs(v - (samples[i] ?? 0)));
      expect(Math.abs((samples[0] ?? 0) - (samples.at(-1) ?? 1)), id).toBeLessThanOrEqual(highest(steps) + 0.001);
    }
  });
});

describe('the players', () => {
  it('computes a sound once, and keeps the one a worker made', () => {
    const library = new SoundLibrary(audio().ctx, gameSounds());
    expect(library.effect('ui-click')).toBe(library.effect('ui-click'));
    const made = library.add('engine', new Float32Array(8));
    expect(library.add('engine', new Float32Array(9))).toBe(made);
    expect(library.loop('engine')).toBe(made);
  });

  it('has every sound computed by a worker, which then ends', async () => {
    const heard: ((event: { data: unknown }) => void)[] = [];
    const answer = vi.fn<(data: unknown) => void>();
    vi.stubGlobal('self', { addEventListener: (_: string, run: (event: { data: unknown }) => void) => heard.push(run), postMessage: answer });
    await import('../../js/modules/audio/sfx/sound-worker.ts');
    const worker = new EventTarget() as Worker;
    const terminate = vi.fn();
    worker.terminate = terminate;
    worker.postMessage = (data: unknown): void => { for (const run of heard) run({ data }); };
    const add = vi.fn();
    prepareSounds({ add }, gameSounds(), worker);
    vi.unstubAllGlobals();
    for (const [data] of answer.mock.calls) worker.dispatchEvent(new MessageEvent('message', { data }));
    expect(add.mock.calls.map(([id]) => String(id)).sort()).toEqual([...SOUND_IDS, ...LOOP_IDS].sort());
    expect(add.mock.calls[0]?.[1]).toEqual(renderEffect(gameSounds().effects['player-collect-star']));
    expect(terminate).toHaveBeenCalledOnce();
  });

  it('says so when the worker fails, and works without one', () => {
    const worker = new EventTarget() as Worker;
    const terminate = vi.fn();
    worker.terminate = terminate;
    worker.postMessage = vi.fn();
    prepareSounds({ add: vi.fn() }, gameSounds(), worker);
    worker.dispatchEvent(Object.assign(new Event('error'), { message: 'blocked' }));
    expect(terminate).toHaveBeenCalledOnce();
    expect(logRecords.map((record) => record.event)).toEqual(['audio.soundWorkerFailed']);
    logRecords.length = 0;
    prepareSounds({ add: vi.fn() }, gameSounds());
    vi.stubGlobal('Worker', vi.fn(() => { throw new TypeError('no module workers'); }));
    prepareSounds({ add: vi.fn() }, gameSounds());
    vi.unstubAllGlobals();
    expect(logRecords.map((record) => record.event)).toEqual(['audio.soundWorkerUnavailable']);
    logRecords.length = 0;
  });

  it('limits copies and restarts of one sound, and all sounds together', () => {
    const { ctx, clock, sources } = audio();
    const library = { effect: () => ({}) as AudioBuffer };
    const player = new EffectPlayer(ctx, {} as AudioNode, library, gameSounds());
    const { copies, gap } = gameSounds().effects['enemy-die'];
    player.play('enemy-die');
    player.play('enemy-die');
    expect(sources).toHaveLength(1);
    for (let i = 0; i < copies; i++) {
      clock.currentTime += gap;
      player.play('enemy-die', { rate: 1.2, volume: 0.5 });
    }
    expect(sources).toHaveLength(copies + 1);
    // The oldest gives way.
    expect(sources.map((s) => s.stopped)).toEqual([1, ...Array.from({ length: copies }, () => 0)]);
    for (const id of SOUND_IDS) player.play(id);
    expect(player.voices).toBe(32);
    for (const source of sources) source.ended();
    expect(player.voices).toBe(0);
  });

  it('starts a loop when needed, follows its level and ends it when silent', () => {
    const { ctx, sources, targets } = audio();
    const loops = new LoopPlayer(ctx, {} as AudioNode, new SoundLibrary(ctx, gameSounds()));
    loops.set(NO_LOOPS);
    expect(sources).toHaveLength(0);
    loops.set({ ...NO_LOOPS, engine: 0.5, shield: 1 });
    loops.set({ ...NO_LOOPS, engine: 0.505, shield: 1 });
    expect(sources.map((s) => [s.loop, s.started])).toEqual([[true, 1], [true, 1]]);
    // Level and pitch of the engine, level of the shield; the tiny change is ignored.
    expect(targets).toEqual([0.5, 1, 1]);
    expect(loops.playing).toEqual(['engine', 'shield']);
    loops.set(NO_LOOPS);
    expect(loops.playing).toEqual([]);
    expect(sources.map((s) => s.stopped)).toEqual([1, 1]);
    sources[0]?.ended();
    loops.set({ ...NO_LOOPS, engine: 1 });
    expect(sources).toHaveLength(3);
  });
});

describe('the going-on sounds of the ship', () => {
  it('follow the engines, the Shield and the Nose Beam', () => {
    const w = newWorld();
    w.player.vel = { x: 300, y: 0 };
    expect(shipLoops(w, 0.3)).toEqual(NO_LOOPS);
    w.player.thrust = 0.6;
    w.player.braking = 0.01;
    w.powers.shield.status = 'active';
    w.run.arsenal.beam.status = 'firing';
    expect(shipLoops(w, 0.3)).toEqual({ engine: 0.6, brake: 0, shield: 1, beam: 1, alarm: 0 });
    w.player.lives = 0;
    expect(shipLoops(w, 0.3)).toEqual(NO_LOOPS);
  });

  it('sound the alarm in Survival while little of the hull is left', () => {
    const w = newWorld({ mode: 'endless' });
    const pool = w.player.health;
    if (pool === null) throw new Error('no health pool');
    pool.hull = pool.hullMax * 0.3;
    expect(shipLoops(w, 0.3).alarm).toBe(0);
    pool.hull -= 1;
    expect(shipLoops(w, 0.3).alarm).toBe(1);
    pool.hull = 0;
    expect(shipLoops(w, 0.3).alarm).toBe(0);
  });
});
