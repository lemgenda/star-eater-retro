import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameSession } from '../../js/modules/app/game-session.ts';
import { SynthAudio } from '../../js/modules/audio/synth-audio.ts';
import { SOUND_IDS } from '../../js/modules/config/schemas.ts';
import { OfflineLeaderboard } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { loadHighScores } from '../../js/modules/persistence/high-scores.ts';
import { loadMeta } from '../../js/modules/persistence/meta-progress.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { NO_INPUT, type World } from '../../js/modules/world/types.ts';
import { config } from '../helpers/world.ts';
import { logRecords } from '../setup.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function session(): { s: GameSession; storage: VersionedStorage; log: string[] } {
  const storage = new VersionedStorage(new MemoryStore());
  const log: string[] = [];
  const s = new GameSession(config(), new LeaderboardService(new OfflineLeaderboard(), storage), storage, {
    attach: () => {
      log.push('attach');
      return () => log.push('detach');
    },
    gameOver: (_w: World, canContinue) => log.push(`over:${String(canContinue)}`),
    victory: () => log.push('victory'),
    perkOffer: () => log.push('perk'),
  });
  return { s, storage, log };
}

const start = { mode: 'campaign', assist: false, name: 'Ace', options: { disableInversion: false } } as const;

describe('GameSession', () => {
  it('runs title, playing, paused and back', async () => {
    const { s, log } = session();
    await s.start(start);
    expect(s.state).toBe('playing');
    const t0 = s.world?.time ?? 0;
    s.step(NO_INPUT, 1 / 60);
    expect(s.world?.time).toBeGreaterThan(t0);
    s.pause();
    const t1 = s.world?.time;
    s.step(NO_INPUT, 1 / 60);
    expect(s.world?.time).toBe(t1);
    s.resume();
    s.quitToTitle();
    expect(s.state).toBe('title');
    expect(log).toEqual(['attach', 'detach']);
  });

  it('ends a campaign run in game over without a continue and records the score', async () => {
    const { s, storage, log } = session();
    await s.start(start);
    const world = s.world;
    if (world === null) throw new Error('expected a world');
    world.player.lives = 1;
    world.player.invulnerable = 0;
    world.flow.phase = 'active';
    world.events.enqueue('player:hit', { livesLeft: 0, source: 'contact', hullDestroyed: false });
    world.player.lives = 0;
    s.step(NO_INPUT, 1 / 60);
    expect(s.state).toBe('over');
    expect(log).toContain('over:false');
    s.continueRun();
    expect(s.state).toBe('over');
    const outcome = await s.finish(false);
    expect(outcome.status).toBe('offline');
    expect(loadHighScores(storage)[0]?.name).toBe('Ace');
  });

  it('continues into Endless after victory and unlocks it for later', async () => {
    const { s, storage } = session();
    await s.start(start);
    const world = s.world;
    if (world === null) throw new Error('expected a world');
    world.events.emit('game:victory', { score: 10 });
    expect(s.state).toBe('victory');
    s.continueIntoEndless();
    expect(s.state).toBe('playing');
    expect(world.run.mode).toBe('endless');
    expect(loadMeta(storage).endlessUnlocked).toBe(true);
    expect(s.finishedRun(false)).toMatchObject({ mode: 'campaign', level: 76 });
  });
});

/** Records the Web Audio graph calls the synthesiser makes. */
function fakeAudioContext(calls: string[]): unknown {
  const param = {
    value: 1,
    setValueAtTime: () => param,
    exponentialRampToValueAtTime: () => param,
    linearRampToValueAtTime: () => param,
    cancelScheduledValues: () => param,
    setTargetAtTime: () => param,
  };
  const node = (kind: string): Record<string, unknown> => ({
    gain: { ...param },
    frequency: { ...param },
    detune: { ...param },
    Q: { ...param },
    playbackRate: { ...param },
    setPeriodicWave: () => undefined,
    type: 'sine',
    buffer: null,
    connect: () => undefined,
    disconnect: () => undefined,
    addEventListener: () => undefined,
    start: () => calls.push(`${kind}.start`),
    stop: () => undefined,
  });
  return class {
    currentTime = 0;
    state = 'suspended';
    addEventListener = (): void => undefined;
    sampleRate = 8000;
    destination = node('destination');
    createGain = (): unknown => node('gain');
    createOscillator = (): unknown => node('osc');
    createBufferSource = (): unknown => node('noise');
    createBiquadFilter = (): unknown => node('filter');
    createPeriodicWave = (): unknown => ({});
    createBuffer = (): unknown => ({ getChannelData: () => new Float32Array(8000) });
    decodeAudioData = (): Promise<unknown> => Promise.resolve({ duration: 3 });
    resume = (): Promise<void> => {
      calls.push('resume');
      return Promise.resolve();
    };
    suspend = (): Promise<void> => {
      calls.push('suspend');
      return Promise.resolve();
    };
  };
}

describe('SynthAudio', () => {
  it('stays silent until unlocked, then plays every sound', async () => {
    const calls: string[] = [];
    vi.stubGlobal('AudioContext', fakeAudioContext(calls));
    const audio = new SynthAudio();
    audio.play('ui-unlock');
    expect(calls).toEqual([]);
    await audio.unlock();
    for (const id of SOUND_IDS) audio.play(id);
    expect(calls.filter((c) => c === 'noise.start').length).toBeGreaterThan(0);
    expect(calls.filter((c) => c === 'osc.start').length).toBeGreaterThan(0);
    audio.setMuted(true);
    audio.setVolume('music', 0.2);
  });

  it('defers score compilation and initial note scheduling until idle', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('requestIdleCallback', (callback: () => void) => setTimeout(callback, 0));
    const calls: string[] = [];
    vi.stubGlobal('AudioContext', fakeAudioContext(calls));
    const audio = new SynthAudio();
    audio.playMusic('level');
    await audio.unlock();
    expect(calls.filter((call) => call === 'osc.start')).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.filter((call) => call === 'osc.start').length).toBeGreaterThan(0);
  });

  it('sequences music and switches tracks', async () => {
    vi.useFakeTimers();
    const calls: string[] = [];
    vi.stubGlobal('AudioContext', fakeAudioContext(calls));
    const audio = new SynthAudio();
    await audio.unlock();
    audio.playMusic('boss.skullReaper');
    audio.playMusic('boss.skullReaper');
    audio.setMusicIntensity(2);
    vi.advanceTimersByTime(2000);
    const played = calls.length;
    expect(played).toBeGreaterThan(0);
    audio.playMusic(null);
    vi.advanceTimersByTime(2000);
    expect(calls.length).toBe(played);
  });

  it('keeps procedural effects available without external recording fetches', async () => {
    const calls: string[] = [];
    vi.stubGlobal('AudioContext', fakeAudioContext(calls));
    vi.stubGlobal('fetch', () => { throw new Error('sound effects must not fetch recordings'); });
    const audio = new SynthAudio();
    await audio.unlock();
    audio.play('enemy-die');
    audio.setThrust(0.8);
    expect(calls).toContain('osc.start');
    expect(calls).not.toContain('noise.start');
    audio.setPaused(true);
    audio.play('enemy-die');
    expect(calls.filter((c) => c === 'suspend')).toHaveLength(1);
  });

  it('degrades to silence where Web Audio is missing', async () => {
    vi.stubGlobal('AudioContext', undefined);
    const audio = new SynthAudio();
    await audio.unlock();
    audio.play('ui-unlock');
    audio.playMusic('level');
    audio.setMusicIntensity(1);
    audio.setThrust(1);
    audio.setPaused(true);
    audio.setPaused(false);
  });

  it('starts music requested before the first user gesture once unlocked', async () => {
    vi.useFakeTimers();
    const calls: string[] = [];
    vi.stubGlobal('AudioContext', fakeAudioContext(calls));
    const audio = new SynthAudio();
    audio.playMusic('level');
    expect(calls).toEqual([]);
    await audio.unlock();
    vi.advanceTimersByTime(100);
    expect(calls.filter((c) => c === 'osc.start').length).toBeGreaterThan(0);
  });
});
