/**
 * Starts what the start screen answered: a mode, a saved game or Santa
 * Adventure. It decides the name, the rights and the ship of the run; the
 * session and the server do the rest.
 */
import { playerNameSchema } from '../../../shared/leaderboard-contract.ts';
import { errorContext, logger } from '../core/logger.ts';
import { loadEndlessRun } from '../endless/endless-run.ts';
import type { Admiral } from '../lemnet/lemnet-state.ts';
import { NO_ADMIN_PLAY, type AdminPlay, type Settings } from '../persistence/settings.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { isSaveSlot, type CloudProgressView } from '../ui/cloud-progress-view.ts';
import { isSantaChoice } from '../ui/santa-invitation.ts';
import { LEMNET_CHOICE } from '../ui/start-options.ts';
import type { WarpPrompt } from '../ui/warp-prompt.ts';
import type { DevOptions } from './dev-options.ts';
import type { GameSession } from './game-session.ts';
import type { SantaDoor } from './santa-door.ts';
import type { TestShip } from './test-ship.ts';

/** What the start screen holds when a run begins. */
export interface StartForm {
  /** The name as it was typed. */
  readonly name: string;
  /** The nickname of an account stands there; it is not a guest name. */
  readonly locked: boolean;
  readonly assist: boolean;
}

export interface RunStarterOptions {
  readonly dev: Pick<DevOptions, 'invincible' | 'startLevel'>;
  readonly storage: StoragePort;
  readonly session: Pick<GameSession, 'start' | 'resumeFrom' | 'startLemnet'>;
  readonly settings: () => Settings;
  readonly changeSettings: (settings: Settings) => void;
  /** Whether the player may use the settings for admins. */
  readonly admin: () => boolean;
  /** Difficulty numbers on test, not published yet. */
  readonly testsDifficulty: () => boolean;
  readonly testShip: Pick<TestShip, 'level'>;
  readonly form: () => StartForm;
  /** The name of a player who gave none. */
  readonly fallbackName: () => string;
  /** The run is about to begin for `name`. */
  readonly ready: (name: string) => void;
  readonly warp: Pick<WarpPrompt, 'enabled'>;
  /** Fetches the trained Admiral of LemNet. */
  readonly admiral: () => Promise<Admiral>;
  readonly cloud: () => Pick<CloudProgressView, 'resume' | 'tokensForRun'> | null;
  readonly santa: Pick<SantaDoor, 'start' | 'refused'>;
  readonly scenes: { readonly show: (scene: 'main-intro') => Promise<boolean> };
  /** Shows a message on the start screen; an empty one takes it away. */
  readonly problem: (message: string) => void;
  readonly resumeFailed: () => string;
  /** Nothing began: the start screen again, until its next run has begun. */
  readonly backToStart: () => Promise<void>;
  /** A run with difficulty numbers on test has begun. */
  readonly trialFlying: () => void;
  /** The scene of a new game has ended. */
  readonly introduced: () => void;
}

export class RunStarter {
  readonly #o: RunStarterOptions;

  constructor(options: RunStarterOptions) {
    this.#o = options;
  }

  async play(choice: string): Promise<void> {
    const { dev, session, warp, storage, scenes } = this.#o;
    const admin: AdminPlay = this.#o.admin() ? this.#o.settings().adminPlay : NO_ADMIN_PLAY;
    const testing = choice === 'endless' && this.#o.testsDifficulty();
    // The dev ?invincible run has always allowed level jumps.
    const warpAllowed = dev.invincible || admin.warp || testing;
    const name = this.#name();
    const options = (): { readonly disableInversion: boolean } => ({ disableInversion: this.#o.settings().disableInversion });
    warp.enabled = warpAllowed && !isSaveSlot(choice) && !isSantaChoice(choice) && choice !== LEMNET_CHOICE;
    this.#o.ready(name);
    if (isSaveSlot(choice)) {
      const resumable = await this.#o.cloud()?.resume(choice);
      if (resumable === undefined || resumable === null) {
        this.#o.problem(this.#o.resumeFailed());
        await this.#o.backToStart();
        return;
      }
      this.#o.problem('');
      session.resumeFrom({ name, options: options(), ...resumable });
      return;
    }
    if (choice === LEMNET_CHOICE) {
      session.startLemnet({ name, options: { ...options(), invincible: dev.invincible || admin.indestructible, killerRam: admin.killerRam } }, await this.#admiral());
      return;
    }
    const tokens = this.#o.cloud()?.tokensForRun();
    const purse = tokens === undefined ? {} : { tokens };
    if (isSantaChoice(choice)) {
      if (await this.#o.santa.start(choice, { name, options: options(), ...purse })) return;
      const title = this.#o.backToStart();
      this.#o.santa.refused();
      await title;
      return;
    }
    const endless = choice === 'endless';
    const shipLevel = endless ? this.#o.testShip.level : null;
    const fresh = testing || shipLevel !== null;
    const stored = endless && !fresh ? loadEndlessRun(storage) : null;
    const introduced = stored === null && !fresh && await scenes.show('main-intro');
    await session.start({
      mode: endless ? 'endless' : 'campaign',
      assist: this.#o.settings().assist,
      name,
      options: { ...options(), invincible: dev.invincible || admin.indestructible, warp: warpAllowed, killerRam: admin.killerRam },
      ...(dev.startLevel === null || endless ? {} : { startLevel: dev.startLevel }),
      ...(shipLevel === null ? {} : { testShip: shipLevel }),
      ...purse,
      ...(stored === null ? {} : { resume: stored }),
    });
    if (testing) this.#o.trialFlying();
    if (introduced) this.#o.introduced();
  }

  /** The trained Admiral; without it the fixed rules take its place. */
  async #admiral(): Promise<Admiral | undefined> {
    try {
      return await this.#o.admiral();
    } catch (error) {
      logger.warning('lemnet.admiralFallback', errorContext(error));
      return undefined;
    }
  }

  /** The name of the run; what the start screen holds is kept in the settings. */
  #name(): string {
    const { name, locked, assist } = this.#o.form();
    const parsed = playerNameSchema.safeParse(name);
    const settings = this.#o.settings();
    // The nickname is not a guest name: keep the saved one for when the player signs out.
    const playerName = locked ? settings.playerName : parsed.success ? parsed.data : '';
    this.#o.changeSettings({ ...settings, playerName, assist });
    return parsed.success ? parsed.data : this.#o.fallbackName();
  }
}
