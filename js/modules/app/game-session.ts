/**
 * App-level run lifecycle (guide 6.4): title, playing, paused, choosing a
 * run perk, game over, victory. Owns the World and the run ticket; the UI talks only to this.
 */
import type { RunTicket } from '../../../shared/leaderboard-contract.ts';
import type { TokenKind, TokenPurse } from '../../../shared/progress-contract.ts';
import type { GameConfig } from '../config/game-config.ts';
import { StateMachine } from '../core/state-machine.ts';
import type { FinishedRun, LeaderboardService, SubmitOutcome } from '../leaderboard/leaderboard-service.ts';
import { updateMeta } from '../persistence/meta-progress.ts';
import { loadProfile, recordRun, toSnapshot } from '../profile/hangar-profile.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { canContinue, continueFromCheckpoint, enterEndless, jumpToLevel } from '../progression/level-flow.ts';
import type { PerkId, PerkOfferReason } from '../config/endless-schema.ts';
import { choosePerk } from '../endless/perks.ts';
import { captureRun, restoreRun, type RunSnapshot } from '../saves/run-snapshot.ts';
import { EndlessRun } from '../endless/endless-run.ts';
import { randomSeed } from '../core/rng.ts';
import { startRun, stepWorld } from '../simulation/simulation.ts';
import type { GameMode, InputSnapshot, SimulationOptions, World } from '../world/types.ts';

/** Any admin or dev testing aid makes a practice run: never ranked, saved or fed to the hangar. */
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
  /** A mini-boss fell: show the offered run perks; play waits for `choosePerk`. */
  perkOffer(world: World, choices: readonly PerkId[], reason: PerkOfferReason): void;
  /** A boss level was cleared in a ranked run: the moment for an autosave (design Section 6.1). */
  autosave?(point: SavePoint): void;
  /** A Save or Load Token was picked up in a ranked run (design Section 6.2). */
  tokenCollected?(kind: TokenKind, world: World, ticket: RunTicket): void;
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
  readonly tokens?: TokenPurse;
}

export interface StartOptions {
  readonly mode: GameMode;
  readonly assist: boolean;
  readonly name: string;
  readonly options: SimulationOptions;
  /** Dev-only start level; makes the run a practice run. */
  readonly startLevel?: number;
  /** The account's tokens; token pickups drop only in ranked online runs of an Ace. */
  readonly tokens?: TokenPurse;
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
  readonly #config: GameConfig;
  readonly #leaderboard: LeaderboardService;
  readonly #storage: StoragePort;
  readonly #hooks: SessionHooks;
  /** The player's one Endless run on this device (spec 20.2). */
  readonly endlessRun: EndlessRun;

  constructor(config: GameConfig, leaderboard: LeaderboardService, storage: StoragePort, hooks: SessionHooks) {
    this.#config = config;
    this.#leaderboard = leaderboard;
    this.#storage = storage;
    this.#hooks = hooks;
    this.endlessRun = new EndlessRun(storage, config.endless.run);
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
    const started = await this.#leaderboard.startRun(opts.mode);
    this.#ticket = started.ticket;
    this.#name = opts.name;
    this.#detach?.();
    this.#practice = isPracticeRun(opts.options) || opts.startLevel !== undefined;
    const profile = toSnapshot(loadProfile(this.#storage));
    // Starting Endless is a new run; a practice run never replaces the real one.
    let hangar = profile;
    if (opts.mode === 'endless') hangar = this.#practice ? this.endlessRun.hangarFor(profile) : this.endlessRun.begin(profile);
    const world = startRun(this.#config, {
      seed: started.seed,
      mode: opts.mode,
      assist: opts.assist,
      options: opts.options,
      hangar,
      ...(opts.startLevel === undefined ? {} : this.#practiceStart(opts.startLevel)),
      ...(opts.tokens === undefined || started.ticket === null || this.#practice ? {} : { tokens: opts.tokens }),
    });
    this.#begin(world);
  }

  /**
   * Continue a cloud save as a new ranked run (decision 4: it counts as a
   * continue). An Endless save becomes the player's one Endless run.
   */
  resumeFrom(opts: ResumeOptions): void {
    this.#restore(opts.snapshot, opts.ticket, opts.ticket.seed, opts);
  }

  /**
   * Continue the Endless run kept on this device. The server has not seen
   * its play time, so the run is scored on this device only. False when
   * there is no run to continue.
   */
  resumeLocal(opts: Pick<ResumeOptions, 'name' | 'options'>): boolean {
    const snapshot = this.endlessRun.snapshot;
    if (snapshot === null) return false;
    this.#restore(snapshot, null, randomSeed(), opts);
    return true;
  }

  #restore(snapshot: RunSnapshot, ticket: RunTicket | null, seed: number, opts: Omit<ResumeOptions, 'ticket' | 'snapshot'>): void {
    this.fsm.transition('starting');
    this.#ticket = ticket;
    this.#name = opts.name;
    this.#detach?.();
    this.#practice = false;
    const profile = toSnapshot(loadProfile(this.#storage));
    const world = restoreRun(this.#config, snapshot, {
      seed,
      options: opts.options,
      hangar: snapshot.mode === 'endless' ? this.endlessRun.hangarFor(profile) : profile,
      ...(opts.tokens === undefined ? {} : { tokens: opts.tokens }),
    });
    this.endlessRun.keep(captureRun(world));
    this.#begin(world);
  }

  #begin(world: World): void {
    this.#world = world;
    this.#saveAfterPerk = false;
    this.#savePoint = null;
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
    world.events.on('game:over', (e) => {
      if (this.fsm.state !== 'playing') return;
      this.fsm.transition('over');
      if (this.#ticket !== null && !this.#practice) {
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
    if (this.fsm.state === 'playing' && this.#world !== null) stepWorld(this.#world, input, dt);
  }

  /** Admin warp in a warp practice run; false when not allowed now. */
  jumpToLevel(level: number): boolean {
    if (this.fsm.state !== 'playing' || this.#world === null || !this.#practice) return false;
    return jumpToLevel(this.#world, level);
  }

  pause(): void {
    if (this.fsm.state === 'playing') this.fsm.transition('paused');
  }

  resume(): void {
    if (this.fsm.state === 'paused') this.fsm.transition('playing');
  }

  /** Take an offered run perk and resume play. */
  choosePerk(id: PerkId): void {
    const world = this.#world;
    if (world === null || this.fsm.state !== 'choosing') return;
    if (!choosePerk(world, id)) return;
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
      this.#saveAfterPerk = cleared;
      this.#markSavePoint(world);
    });
  }

  /** Capture once any offered perk is chosen, so the save includes it. */
  #markSavePoint(world: World): void {
    if (world.run.perkOffer !== null || world !== this.#world || this.#practice) return;
    const snapshot = captureRun(world);
    this.endlessRun.keep(snapshot);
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
    continueFromCheckpoint(world);
    this.fsm.transition('playing');
  }

  continueIntoEndless(): void {
    const world = this.#world;
    if (world === null || this.fsm.state !== 'victory') return;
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
    updateMeta(this.#storage, {
      level: finished.level,
      bosses: finished.bosses,
      endless: victory || (world?.run.unlocks.has('endless') ?? false),
    });
    const outcome = await this.#leaderboard.finishRun(this.#ticket, finished);
    this.#ticket = null;
    return outcome;
  }

  /**
   * A dev start at a later level brings the rewards of the bosses it skips,
   * and the StarBlaster once it starts past the gun's unlock window.
   */
  #practiceStart(level: number): { startLevel: number; practiceRewards: true; armed: boolean } {
    return { startLevel: level, practiceRewards: true, armed: level > this.#config.arsenal.starBlaster.unlock.toLevel };
  }

  /** Practice runs (invincible, level skip) never feed the hangar. */
  #saveProfile(world: World): void {
    if (!this.#practice) recordRun(this.#storage, world);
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
