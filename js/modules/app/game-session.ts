/**
 * App-level run lifecycle (guide 6.4): title, playing, paused, choosing a
 * run perk, game over, victory. Owns the World and the run ticket; the UI talks only to this.
 */
import type { RunTicket } from '../../../shared/leaderboard-contract.ts';
import type { MasteryCounter, TokenKind, TokenPurse } from '../../../shared/progress-contract.ts';
import type { DifficultyRules } from '../config/difficulty-schema.ts';
import type { GameConfig } from '../config/game-config.ts';
import { randomSeed } from '../core/rng.ts';
import { StateMachine } from '../core/state-machine.ts';
import type { FinishedRun, LeaderboardService, SubmitOutcome } from '../leaderboard/leaderboard-service.ts';
import { loadMeta, updateMeta } from '../persistence/meta-progress.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { canContinue, continueFromCheckpoint, enterEndless, jumpToLevel } from '../progression/level-flow.ts';
import type { PerkId, PerkOfferReason } from '../config/endless-schema.ts';
import { choosePerk } from '../endless/perks.ts';
import { EMPTY_HANGAR } from '../mastery/mastery-tracker.ts';
import { hangarForRun, hangarForLentShip, keepRunProgress, saveEndlessRun } from '../endless/endless-run.ts';
import { captureRun, restoreRun, type RunSnapshot } from '../saves/run-snapshot.ts';
import type { PlayRecorder } from '../recording/play-recorder.ts';
import { worldOfPlay, type PlayStart } from '../recording/play-start.ts';
import { applySantaSeason } from '../santa/santa-ship.ts';
import type { SantaEntry, SantaSeason } from '../santa/santa-season.ts';
import { newLemnet, type Admiral } from '../lemnet/lemnet-state.ts';
import { RULE_ADMIRAL } from '../lemnet/rule-admiral.ts';
import { startRun, stepWorld } from '../simulation/simulation.ts';
import type { GameMode, InputSnapshot, SimulationOptions, World } from '../world/types.ts';
import { practiceStart } from '../world/world.ts';
import { onLevelWon } from '../progression/level-end.ts';

/** Any testing aid makes a practice run: never ranked, saved or fed to the hangar. */
const isPracticeRun = (options: SimulationOptions): boolean =>
  options.invincible === true || options.warp === true || options.killerRam === true;

export type SessionState = 'title' | 'starting' | 'playing' | 'paused' | 'choosing' | 'over' | 'victory';

const TRANSITIONS: Readonly<Record<SessionState, readonly SessionState[]>> = {
  title: ['starting'],
  starting: ['playing', 'title'],
  playing: ['paused', 'choosing', 'over', 'victory', 'title'],
  paused: ['playing', 'title'],
  choosing: ['playing', 'title'],
  over: ['playing', 'title'],
  victory: ['playing', 'title'],
};

export interface SessionHooks {
  /** Called for every new World so presentation can subscribe to its events. */
  attach(world: World): () => void;
  gameOver(world: World, canContinue: boolean): void;
  victory(world: World): void;
  /** A big boss fell: show the offered run perks; play waits for `choosePerk`. */
  perkOffer(world: World, choices: readonly PerkId[], reason: PerkOfferReason): void;
  /** Whether a run starts with the bonus perk of a finished campaign; left out, the progress on this device decides. */
  bonusPerk?(): boolean;
  /** A boss level was cleared in a ranked run: the moment for an autosave (design Section 6.1). */
  autosave?(point: SavePoint): void;
  /** A token for the account was picked up in a ranked run (design Section 6.2). */
  tokenCollected?(kind: TokenKind, world: World, ticket: RunTicket): void;
  /** The difficulty a run starts with; left out, that of the game's own file. */
  difficulty?(): DifficultyRules;
  /** A level was cleared or the run was lost: what it earned is in the hangar profile. */
  progressKept?(): void;
  /** Writes down the run that begins, for a beta tester; null for everyone else. */
  recorder?(): PlayRecorder | null;
  /** Santa Adventure: a level begins, any perk chosen; the server keeps the run from here. */
  santaLevel?(snapshot: RunSnapshot): void;
}

/** A ranked run as it stood at the start of its current level: what a save stores. */
export interface SavePoint {
  readonly ticket: RunTicket;
  readonly snapshot: RunSnapshot;
}

/** Continuing a cloud autosave: the new run's ticket and the stored snapshot. */
export interface ResumeOptions {
  readonly name: string;
  readonly options: SimulationOptions;
  readonly ticket: RunTicket;
  readonly snapshot: RunSnapshot;
  /** The account's tokens, so token pickups can drop in the continued run. */
  readonly tokens?: Partial<TokenPurse>;
}

export interface StartOptions {
  readonly mode: GameMode;
  readonly assist: boolean;
  readonly name: string;
  readonly options: SimulationOptions;
  /** Dev-only start level; makes the run a practice run. */
  readonly startLevel?: number;
  /** A beta tester's Survival with every part of the ship at this level; makes the run a practice run. */
  readonly testShip?: number;
  /** The account's tokens; token pickups drop only in ranked online runs, and only the kinds given here. */
  readonly tokens?: Partial<TokenPurse>;
  /** The stored Endless run to resume (spec 20.2): a new ranked run that carries its state on. */
  readonly resume?: RunSnapshot;
}

/** A visit to Santa Adventure: the server's ticket and values, and the run where it was left. */
export interface SantaOptions {
  readonly name: string;
  readonly options: SimulationOptions;
  readonly ticket: RunTicket;
  readonly entry: SantaEntry;
  readonly snapshot: RunSnapshot | null;
  readonly tokens?: Partial<TokenPurse>;
}

export class GameSession {
  readonly fsm = new StateMachine<SessionState>('title', TRANSITIONS);
  /** Invincible or level-skipping dev runs are never ranked or saved. */
  #practice = false;
  #world: World | null = null;
  #ticket: RunTicket | null = null;
  #name = '';
  #detach: (() => void) | null = null;
  /** An autosave waits while a run perk is being chosen. */
  #saveAfterPerk = false;
  /** The current level's start, once any perk is chosen; null in practice or offline runs. */
  #savePoint: SavePoint | null = null;
  /** Santa Adventure: the values of the day, taken at the next level start. */
  #season: SantaSeason | null = null;
  /** Santa Adventure: the current level's start has gone to the server. */
  #levelSent = false;
  /** Santa Adventure: whole mastery uses already flushed to the hangar during this visit. */
  #santaSaved: Record<MasteryCounter, number> = { ...EMPTY_HANGAR.counters };
  /** Writes this run down, or null. */
  #recorder: PlayRecorder | null = null;
  readonly #config: GameConfig;
  readonly #leaderboard: LeaderboardService;
  readonly #storage: StoragePort;
  readonly #hooks: SessionHooks;

  constructor(config: GameConfig, leaderboard: LeaderboardService, storage: StoragePort, hooks: SessionHooks) {
    this.#config = config;
    this.#leaderboard = leaderboard;
    this.#storage = storage;
    this.#hooks = hooks;
  }

  get world(): World | null {
    return this.#world;
  }

  /** Whether this run is a practice run: never ranked, saved or fed to the hangar. */
  get practice(): boolean {
    return this.#practice;
  }

  get state(): SessionState {
    return this.fsm.state;
  }

  async start(opts: StartOptions): Promise<void> {
    this.fsm.transition('starting');
    const started = await this.#leaderboard.startRun(opts.mode, opts.resume?.playTime);
    this.#ticket = started.ticket;
    this.#name = opts.name;
    this.#detach?.();
    this.#practice = isPracticeRun(opts.options) || opts.startLevel !== undefined || opts.testShip !== undefined;
    const hangar = opts.testShip === undefined ? hangarForRun(this.#storage) : hangarForLentShip(this.#storage);
    const bonusPerk = this.#bonusPerk();
    const tokens = opts.tokens === undefined || started.ticket === null || this.#practice ? {} : { tokens: opts.tokens };
    const config = this.#runConfig();
    const shared = { seed: started.seed, options: opts.options, hangar, bonusPerk, ...tokens };
    this.#play(config, opts.resume === undefined
      ? {
          ...shared,
          mode: opts.mode,
          assist: opts.assist,
          ...(opts.startLevel === undefined ? {} : practiceStart(this.#config, opts.startLevel)),
          ...(opts.testShip === undefined ? {} : { testShip: opts.testShip }),
        }
      : { ...shared, snapshot: opts.resume });
  }

  /** Continue a cloud autosave as a new ranked run (decision 4: it counts as a continue). */
  resumeFrom(opts: ResumeOptions): void {
    this.fsm.transition('starting');
    this.#ticket = opts.ticket;
    this.#name = opts.name;
    this.#detach?.();
    this.#practice = false;
    this.#play(this.#runConfig(), {
      snapshot: opts.snapshot,
      seed: opts.ticket.seed,
      options: opts.options,
      hangar: hangarForRun(this.#storage),
      bonusPerk: this.#bonusPerk(),
      ...(opts.tokens === undefined ? {} : { tokens: opts.tokens }),
    });
  }

  /** The world of a run, and its recording from the same values. */
  #play(config: GameConfig, start: PlayStart): void {
    const world = worldOfPlay(config, start);
    this.#recorder = this.#hooks.recorder?.() ?? null;
    this.#recorder?.begin(start, config.difficulty);
    this.#begin(world);
  }

  /** Santa Adventure: the server keeps this run, its lives and its Presents; no other board or save sees it. */
  startSanta(opts: SantaOptions): void {
    this.fsm.transition('starting');
    this.#ticket = opts.ticket;
    this.#name = opts.name;
    this.#detach?.();
    this.#practice = false;
    this.#santaSaved = { ...EMPTY_HANGAR.counters };
    this.#recorder?.forget();
    this.#recorder = null;
    const shared = {
      seed: opts.ticket.seed,
      options: opts.options,
      hangar: hangarForLentShip(this.#storage),
      bonusPerk: this.#bonusPerk(),
      santa: opts.entry,
      ...(opts.tokens === undefined ? {} : { tokens: opts.tokens }),
    };
    this.#begin(opts.snapshot === null ? startRun(this.#config, { ...shared, mode: 'endless', assist: false }) : restoreRun(this.#config, opts.snapshot, shared));
  }

  /** LemNet: round after round against the fleets of the Admiral. It is still tested, so it is a practice run. */
  startLemnet(opts: Pick<StartOptions, 'name' | 'options'>, admiral: Admiral = RULE_ADMIRAL): void {
    this.fsm.transition('starting');
    this.#ticket = null;
    this.#name = opts.name;
    this.#detach?.();
    this.#practice = true;
    this.#recorder?.forget();
    this.#recorder = null;
    this.#begin(startRun(this.#runConfig(), {
      seed: randomSeed(),
      options: opts.options,
      hangar: hangarForRun(this.#storage),
      bonusPerk: false,
      mode: 'endless',
      assist: false,
      lemnet: newLemnet(admiral),
    }));
  }

  /** The server's values of the day, for the next level. */
  setSantaSeason(season: SantaSeason): void {
    if (this.#world?.run.santa) this.#season = season;
  }

  /** Midnight set the lives back: `count` more, or fewer when some were collected. False when the run has ended and cannot take them. */
  addSantaLives(count: number): boolean {
    const world = this.#world;
    if (world === null) return false;
    if (world.run.santa === null || this.fsm.state === 'over' || this.fsm.state === 'title') return false;
    world.player.lives = Math.max(1, Math.min(world.config.rules.player.maxLives, world.player.lives + count));
    return true;
  }

  #runConfig(): GameConfig {
    return { ...this.#config, difficulty: this.#hooks.difficulty?.() ?? this.#config.difficulty };
  }

  #bonusPerk(): boolean {
    return this.#hooks.bonusPerk?.() ?? loadMeta(this.#storage).endlessUnlocked;
  }

  #begin(world: World): void {
    this.#world = world;
    this.#saveAfterPerk = false;
    this.#savePoint = null;
    this.#season = null;
    this.#levelSent = false;
    this.#detach = this.#hooks.attach(world);
    this.#watchBossLevels(world);
    world.events.on('token:collected', (e) => {
      if (this.#ticket !== null && !this.#practice) this.#hooks.tokenCollected?.(e.kind, world, this.#ticket);
    });
    for (const moment of ['level:cleared', 'boss:defeated', 'mastery:badge', 'game:over', 'game:victory'] as const) {
      world.events.on(moment, () => {
        this.#saveProfile(world);
      });
    }
    // The end of a level sends the profile to the account; leaving a run does it from the start screen.
    const send = (): void => {
      if (!this.#practice) this.#hooks.progressKept?.();
    };
    onLevelWon(world.events, send);
    world.events.on('game:over', send);
    world.events.on('game:victory', send);
    world.events.on('game:over', (e) => {
      if (this.fsm.state !== 'playing') return;
      this.fsm.transition('over');
      if (this.#ticket !== null && !this.#practice && world.run.santa === null) {
        this.#leaderboard.savePending(this.#ticket, this.finishedRun(false));
      }
      this.#hooks.gameOver(world, e.canContinue);
    });
    world.events.on('perk:offered', (e) => {
      if (this.fsm.state !== 'playing') return;
      this.fsm.transition('choosing');
      this.#hooks.perkOffer(world, e.choices, e.reason);
    });
    world.events.on('game:victory', () => {
      if (this.fsm.state !== 'playing') return;
      this.fsm.transition('victory');
      this.#hooks.victory(world);
    });
    this.fsm.transition('playing');
  }

  step(input: InputSnapshot, dt: number): void {
    if (this.fsm.state !== 'playing' || this.#world === null) return;
    stepWorld(this.#world, input, dt);
    this.#recorder?.step(input, this.#world);
  }

  /** Admin warp in a warp practice run; false when not allowed now. */
  jumpToLevel(level: number): boolean {
    if (this.fsm.state !== 'playing' || this.#world === null || !this.#practice) return false;
    this.#recorder?.close();
    return jumpToLevel(this.#world, level);
  }

  pause(): void {
    if (this.fsm.state !== 'playing') return;
    this.fsm.transition('paused');
    // A hidden page pauses, and the player may never come back to it.
    if (this.#world !== null) this.#saveProfile(this.#world);
  }

  resume(): void {
    if (this.fsm.state === 'paused') this.fsm.transition('playing');
  }

  /** Take an offered run perk and resume play. */
  choosePerk(id: PerkId): void {
    const world = this.#world;
    if (world === null || this.fsm.state !== 'choosing') return;
    if (!choosePerk(world, id)) return;
    this.#recorder?.perk(id);
    this.fsm.transition('playing');
    if (this.#savePoint === null) this.#markSavePoint(world);
  }

  /** The run at the start of its current level, for a manual save; null when none can be made. */
  get savePoint(): SavePoint | null {
    return this.#savePoint;
  }

  /**
   * Every level start is a save point (nothing is on the field yet); one
   * that follows a cleared boss level is also an autosave.
   */
  #watchBossLevels(world: World): void {
    let bossLevel: number | null = null;
    world.events.on('level:started', (e) => {
      const cleared = bossLevel !== null && e.level > bossLevel;
      bossLevel = e.isBoss ? e.level : null;
      this.#savePoint = null;
      if (this.#season !== null) applySantaSeason(world, this.#season);
      this.#season = null;
      this.#levelSent = false;
      this.#saveAfterPerk = cleared;
      this.#markSavePoint(world);
    });
  }

  /**
   * Capture once any offered perk is chosen, so the save includes it. An
   * Endless run also keeps it as the stored run on this device, online or
   * not (spec 20.2).
   */
  #markSavePoint(world: World): void {
    if (world.run.perkOffer !== null || world !== this.#world || this.#practice) return;
    if (world.run.santa !== null) {
      // A perk chosen later in the level must not move the start of it.
      if (!this.#levelSent) this.#hooks.santaLevel?.(captureRun(world));
      this.#levelSent = true;
      return;
    }
    const snapshot = captureRun(world);
    saveEndlessRun(this.#storage, snapshot);
    if (this.#ticket === null) return;
    this.#savePoint = { ticket: this.#ticket, snapshot };
    if (this.#saveAfterPerk) {
      this.#saveAfterPerk = false;
      this.#hooks.autosave?.(this.#savePoint);
    }
  }

  continueRun(): void {
    const world = this.#world;
    // Campaign runs never continue (spec 13.1): only an Endless checkpoint can.
    if (world === null || this.fsm.state !== 'over' || !canContinue(world)) return;
    this.#recorder?.close();
    continueFromCheckpoint(world);
    this.fsm.transition('playing');
  }

  continueIntoEndless(): void {
    const world = this.#world;
    if (world === null || this.fsm.state !== 'victory') return;
    this.#recorder?.close();
    enterEndless(world);
    updateMeta(this.#storage, { level: world.run.maxLevel, bosses: world.run.bossesDefeated, endless: true });
    this.fsm.transition('playing');
  }

  finishedRun(victory: boolean): FinishedRun {
    const world = this.#world;
    if (world === null) throw new Error('No run in progress');
    const run = world.run;
    return {
      name: this.#name,
      score: run.bestScore,
      level: run.maxLevel,
      mode: run.startMode,
      bosses: run.bossesDefeated,
      durationS: Math.floor(run.playTime),
      assist: run.assist,
      continues: run.continues,
      victory,
    };
  }

  /** Submit the run and return to the title. */
  async finish(victory: boolean): Promise<SubmitOutcome> {
    const finished = this.finishedRun(victory);
    const world = this.#world;
    if (this.#practice) {
      this.#ticket = null;
      return { status: 'practice', localRank: null };
    }
    // Survival played after skipping the campaign leaves the campaign map as it was.
    if (finished.mode === 'campaign' || loadMeta(this.#storage).endlessUnlocked) {
      updateMeta(this.#storage, {
        level: finished.level,
        bosses: finished.bosses,
        // An Endless run holds every unlock from the start: only a campaign run earns it.
        endless: victory || (finished.mode === 'campaign' && (world?.run.unlocks.has('endless') ?? false)),
      });
    }
    const outcome = await this.#leaderboard.finishRun(this.#ticket, finished);
    this.#ticket = null;
    return outcome;
  }

  /** Practice runs (invincible, level skip, test ships) never feed the hangar. */
  #saveProfile(world: World): void {
    if (!this.#practice) keepRunProgress(this.#storage, world, this.#santaSaved);
  }

  quitToTitle(): void {
    if (this.#world !== null) this.#saveProfile(this.#world);
    this.#detach?.();
    this.#detach = null;
    this.#world = null;
    this.#ticket = null;
    if (this.fsm.state !== 'title') this.fsm.transition('title');
  }
}
