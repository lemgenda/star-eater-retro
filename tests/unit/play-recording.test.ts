/** Recorded runs: what a person played comes out of the replay step by step, and a file that does not fit says so. */
import { describe, expect, it } from 'vitest';
import { GameSession } from '../../js/modules/app/game-session.ts';
import { OfflineLeaderboard } from '../../js/modules/leaderboard/http-leaderboard.ts';
import { LeaderboardService } from '../../js/modules/leaderboard/leaderboard-service.ts';
import { STEP } from '../../js/modules/core/game-loop.ts';
import { MemoryStore, VersionedStorage } from '../../js/modules/persistence/storage-port.ts';
import { defaultProfile, toSnapshot } from '../../js/modules/profile/hangar-profile.ts';
import { PlayRecorder } from '../../js/modules/recording/play-recorder.ts';
import { CHECK_STEPS, checkOf, packMove, playRecordingSchema, unpackMove, type PlayRecording } from '../../js/modules/recording/play-recording.ts';
import { captureRun } from '../../js/modules/saves/run-snapshot.ts';
import { startRun } from '../../js/modules/simulation/simulation.ts';
import { NO_INPUT, type InputSnapshot, type World } from '../../js/modules/world/types.ts';
import { replayPlay } from '../../tooling/play-replay.ts';
import { botInput } from '../../tooling/bot-pilot.ts';
import { config } from '../helpers/world.ts';

const OPTIONS = { disableInversion: false };
const stored = (recorder: PlayRecorder): PlayRecording => playRecordingSchema.parse(JSON.parse(JSON.stringify(recorder.recording)));

function newSession(recorder: PlayRecorder | null): GameSession {
  const storage = new VersionedStorage(new MemoryStore());
  const session: GameSession = new GameSession(config(), new LeaderboardService(new OfflineLeaderboard(), storage), storage, {
    attach: () => () => undefined,
    gameOver: () => undefined,
    victory: () => undefined,
    perkOffer: () => undefined,
    bonusPerk: () => true,
    recorder: () => recorder,
  });
  return session;
}

/** The bot of the tests plays; it takes the last perk of an offer, which the training would not. */
function play(session: GameSession, steps: number, extra: (i: number) => Partial<InputSnapshot> = () => ({})): World {
  const { world } = session;
  if (world === null) throw new Error('No run');
  for (let i = 0; i < steps; i++) {
    const perk = world.run.perkOffer?.at(-1);
    if (session.state === 'choosing' && perk !== undefined) session.choosePerk(perk);
    session.step({ ...botInput(world), ...extra(i) }, STEP);
  }
  return world;
}

describe('a recorded run', () => {
  it.each([
    ['the campaign', { mode: 'campaign' }],
    ['Survival', { mode: 'endless' }],
    ['a test ship in Survival', { mode: 'endless', testShip: 7 }],
    ['a practice run from a higher level', { mode: 'endless', startLevel: 90 }],
  ] as const)('is played again exactly: %s', async (_name, how) => {
    const recorder = new PlayRecorder('1.2.3');
    const session = newSession(recorder);
    await session.start({ ...how, assist: false, name: 'Tess', options: OPTIONS });
    const world = play(session, 1500);
    const recording = stored(recorder);
    const { transitions, complete } = replayPlay(config(), recording);
    expect(complete).toBe(true);
    expect(transitions).toHaveLength(recorder.steps);
    expect(recording.checks).toHaveLength(Math.floor(recorder.steps / CHECK_STEPS));
    if (recorder.steps % CHECK_STEPS === 0) expect(recording.checks.at(-1)).toEqual(checkOf(world));
    expect(transitions.some((line) => line.action.fire === 1 || line.action.move_dir > 0)).toBe(true);
    // The bonus perk belongs to the first level of Survival, not to a jump to a later one.
    if (how.mode === 'endless' && !('startLevel' in how)) expect(recording.perks.length).toBeGreaterThan(0);
    expect(JSON.stringify(recording)).not.toContain('Tess');
  });

  it('goes on from a stored level', async () => {
    const from = captureRun(startRun(config(), { seed: 4, mode: 'endless', assist: false, bonusPerk: false }));
    const recorder = new PlayRecorder('1.2.3');
    const session = newSession(recorder);
    await session.start({ mode: 'endless', assist: false, name: 'Tess', options: OPTIONS, resume: from });
    play(session, 600);
    expect(replayPlay(config(), stored(recorder))).toMatchObject({ complete: true });
  });

  it('keeps the controls of the keyboard, and calls the engine a move ahead', async () => {
    const recorder = new PlayRecorder('1.2.3');
    const session = newSession(recorder);
    await session.start({ mode: 'campaign', assist: false, name: 'Tess', options: OPTIONS });
    play(session, 240, (i) => ({ moveX: 0, moveY: 0, turnX: i < 60 ? 1 : 0, thrustHeld: i >= 60 && i < 180, brakeHeld: i >= 180 }));
    const { transitions, complete } = replayPlay(config(), stored(recorder));
    expect(complete).toBe(true);
    expect(transitions[30]?.action.move_dir).toBe(0);
    expect(transitions[100]?.action.move_dir).toBeGreaterThan(0);
    expect(transitions[200]?.action.move_dir).toBe(0);
  });

  it('is cut where the replay leaves it', async () => {
    const recorder = new PlayRecorder('1.2.3');
    const session = newSession(recorder);
    await session.start({ mode: 'campaign', assist: false, name: 'Tess', options: OPTIONS });
    play(session, CHECK_STEPS * 5);
    const recording = stored(recorder);
    const checks = recording.checks.map((check, i): [number, number, number] => (i === 3 ? [check[0] + 1, check[1], check[2]] : check));
    const { transitions, complete } = replayPlay(config(), { ...recording, checks });
    expect(complete).toBe(false);
    expect(transitions).toHaveLength(CHECK_STEPS * 3);
  });
});

describe('the recorder', () => {
  it('writes equal steps once, and every control comes back', () => {
    const inputs: readonly InputSnapshot[] = [
      { ...NO_INPUT, moveX: 0.25, moveY: -1, fireHeld: true, beamHeld: true },
      { ...NO_INPUT, turnX: -1, thrustHeld: true, shieldPressed: true },
      { ...NO_INPUT, brakeHeld: true, ionPressed: true },
    ];
    for (const input of inputs) expect(unpackMove(packMove(input))).toMatchObject(input);
    const world = startRun(config(), { seed: 1, mode: 'campaign', assist: false });
    const recorder = new PlayRecorder('1.2.3');
    recorder.begin({ hangar: toSnapshot(defaultProfile()), seed: 1, mode: 'campaign', assist: false, options: OPTIONS, bonusPerk: false }, config().difficulty);
    for (let i = 0; i < 50; i++) recorder.step(NO_INPUT, world);
    expect(recorder.recording?.moves).toHaveLength(1);
    recorder.close();
    recorder.step(NO_INPUT, world);
    expect(recorder.steps).toBe(50);
    recorder.forget();
    expect(recorder.recording).toBeNull();
  });

  it('stops at a jump to another level, and nobody else is recorded', async () => {
    const recorder = new PlayRecorder('1.2.3');
    const session = newSession(recorder);
    await session.start({ mode: 'endless', assist: false, name: 'Tess', options: { ...OPTIONS, warp: true } });
    play(session, 60);
    const before = recorder.steps;
    expect(session.jumpToLevel(90)).toBe(true);
    play(session, 60);
    expect(recorder.steps).toBe(before);
    expect(replayPlay(config(), stored(recorder)).complete).toBe(true);
    const free = newSession(null);
    await free.start({ mode: 'campaign', assist: false, name: 'Ana', options: OPTIONS });
    expect(play(free, 10).tick).toBe(10);
  });
});
