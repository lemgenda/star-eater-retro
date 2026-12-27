/**
 * Santa Adventure as the orchestrator sees it: who is invited, how a visit
 * begins and ends, and what it borrows meanwhile (the Santa ship and one of
 * the two styles it is drawn in).
 */
import type { Me } from '../../../shared/accounts-contract.ts';
import type { TokenPurse } from '../../../shared/progress-contract.ts';
import type { SantaStatus } from '../../../shared/santa-contract.ts';
import { isSantaEventActive, maySantaPlay } from '../../../shared/santa-season-2026.ts';
import type { ApiTransport } from '../accounts/api-transport.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import { SantaApi } from '../accounts/santa-api.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { RunSnapshot } from '../saves/run-snapshot.ts';
import type { ModalController } from '../ui/modal-controller.ts';
import { SANTA_CHOICES, SantaInvitation, type SantaChoice } from '../ui/santa-invitation.ts';
import type { SimulationOptions, World } from '../world/types.ts';
import type { GameSession } from './game-session.ts';
import { SantaAdventure } from './santa-adventure.ts';
import type { StylePresenter } from './style-presenter.ts';

export interface SantaDoorOptions {
  /** Null where the game has no accounts server. */
  readonly transport: ApiTransport | null;
  readonly account: () => Me | null;
  readonly modals: ModalController;
  readonly intro: HTMLDialogElement;
  readonly session: () => GameSession;
  readonly styles: Pick<StylePresenter, 'borrow'>;
  /** Leave the run on screen for the start screen; false when it cannot be left now. */
  readonly leave: () => boolean;
}

export class SantaDoor {
  readonly #o: SantaDoorOptions;
  readonly #api: SantaApi | null;
  readonly #run: SantaAdventure | null;
  readonly #invitation: SantaInvitation;
  #flying = false;

  constructor(options: SantaDoorOptions) {
    this.#o = options;
    this.#api = options.transport === null ? null : new SantaApi(options.transport);
    this.#invitation = new SantaInvitation({
      modals: options.modals,
      intro: options.intro,
      invited: () => this.invited,
      status: () => this.#status(),
    });
    this.#run =
      this.#api === null
        ? null
        : new SantaAdventure({
            api: this.#api,
            session: options.session,
            ended: (code) => {
              if (this.#o.leave()) this.#invitation.open(code === 'conflict' ? 'santa.elsewhere' : 'santa.stopped');
            },
          });
  }

  /** The Santa ship flies, whatever the hangar says. */
  get flying(): boolean {
    return this.#flying;
  }

  get invited(): boolean {
    const me = this.#o.account();
    return this.#api !== null && me !== null && maySantaPlay(me.role) && isSantaEventActive();
  }

  sync(): void {
    this.#invitation.sync();
  }

  async board(): Promise<SantaStatus['board']> {
    return (await this.#status()).board;
  }

  /** Begin or go on with the run; false when the server does not allow it now. */
  async start(choice: SantaChoice, player: { readonly name: string; readonly options: SimulationOptions; readonly tokens?: Partial<TokenPurse> }): Promise<boolean> {
    if (this.#run === null) return false;
    try {
      const visit = await this.#run.begin();
      this.#flying = true;
      await this.#o.styles.borrow(SANTA_CHOICES[choice]);
      this.#o.session().startSanta({ ...player, ...visit });
      return true;
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      logger.warning('santa.startFailed', errorContext(error));
      return false;
    }
  }

  /** The start screen is back after a refused start. */
  refused(): void {
    this.#invitation.open('santa.notStarted');
  }

  /** Follow `world` when it is a Santa Adventure run. */
  attach(world: World): () => void {
    return world.run.santa === null || this.#run === null ? () => undefined : this.#run.attach(world);
  }

  level(snapshot: RunSnapshot): void {
    this.#run?.level(snapshot);
  }

  /** True when the server has the last of the run. */
  settle(): Promise<boolean> {
    return this.#run?.settle() ?? Promise.resolve(true);
  }

  /** The run is over: give back the ship and the style. */
  left(): void {
    if (!this.#flying) return;
    this.#flying = false;
    detach(this.settle(), 'santa.settleRejected');
    detach(this.#o.styles.borrow(null), 'santa.styleRejected');
  }

  #status(): Promise<SantaStatus> {
    return this.#api?.status() ?? Promise.reject(new AccountsError('offline'));
  }
}
