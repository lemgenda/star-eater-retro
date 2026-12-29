/**
 * The invitation to Santa Adventure (docs/events/santa-season-2026.md): what
 * today gives, the high scores of the event and the two styles to play in.
 * It opens by itself once per visit to the page, and again from its button
 * on the start screen.
 */
import type { SantaStatus } from '../../../shared/santa-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { byId, make, setText } from './dom.ts';
import { HoloPages } from './holo/holo-pages.ts';
import { getLocale, t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';
import { santaTable } from './santa-board.ts';
import type { StringKey } from './strings-en.ts';

/** What the start screen answers when the player accepts. */
export const SANTA_CHOICES = { 'santa-modern': 'modern', 'santa-futuristic': 'futuristic' } as const;
export type SantaChoice = keyof typeof SANTA_CHOICES;
export const isSantaChoice = (value: string): value is SantaChoice => value in SANTA_CHOICES;

export interface SantaInvitationOptions {
  readonly modals: Pick<ModalController, 'open' | 'close'>;
  /** The start screen, closed with the chosen style. */
  readonly intro: HTMLDialogElement;
  /** Whether this player is invited now. */
  readonly invited: () => boolean;
  readonly status: () => Promise<SantaStatus>;
}

/** `text` after the reason why the player is here again. */
const reasoned = (problem: StringKey | null, text: string): string => (problem === null ? text : `${t(problem)} ${text}`);

export class SantaInvitation {
  readonly dialog = byId('dlg-santa', HTMLDialogElement);
  readonly #o: SantaInvitationOptions;
  readonly #button = byId('intro-santa', HTMLButtonElement);
  readonly #message = byId('santa-message', HTMLElement);
  readonly #facts = byId('santa-facts', HTMLElement);
  readonly #board = byId('santa-board', HTMLElement);
  readonly #play = [...this.dialog.querySelectorAll<HTMLButtonElement>('[data-santa-play]')];
  #shown = false;

  constructor(options: SantaInvitationOptions) {
    this.#o = options;
    new HoloPages(this.dialog);
    this.#button.addEventListener('click', () => {
      this.open();
    });
  }

  /** The account or the screen changed: show the button, and invite once. */
  sync(): void {
    const invited = this.#o.invited();
    this.#button.hidden = !invited;
    if (!invited) {
      this.#o.modals.close(this.dialog);
      return;
    }
    // Never over another dialog, such as the one that signs in.
    const front = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].every((d) => d === this.#o.intro);
    if (this.#shown || !this.#o.intro.open || !front) return;
    this.open();
  }

  /** `problem` says why the player is here again. */
  open(problem: StringKey | null = null): void {
    this.#shown = true;
    this.#facts.replaceChildren();
    this.#board.replaceChildren();
    this.#allow(false);
    setText(this.#message, t(problem ?? 'santa.loading'));
    const chosen = this.#o.modals.open(this.dialog, { dismissable: true }).then((choice) => {
      if (isSantaChoice(choice)) this.#o.modals.close(this.#o.intro, choice);
    });
    detach(chosen, 'santa.dialogRejected');
    detach(this.#load(problem), 'santa.statusRejected');
  }

  async #load(problem: StringKey | null): Promise<void> {
    try {
      this.#show(await this.#o.status(), problem);
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      logger.warning('santa.statusFailed', errorContext(error));
      setText(this.#message, reasoned(problem, t('santa.offline')));
    }
  }

  #show(status: SantaStatus, problem: StringKey | null): void {
    const midnight = new Intl.DateTimeFormat(getLocale(), { timeStyle: 'short' }).format(status.livesResetAt);
    // The event ends with this day, so its boundary is already the next one.
    const lastDay = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'short' }).format(status.endsAt - 1);
    const none = status.lives === 0;
    setText(this.#message, reasoned(problem, t(none ? 'santa.noLives' : status.started ? 'santa.goOn' : 'santa.ready', { time: midnight })));
    const facts: readonly (readonly [StringKey, string])[] = [
      ['santa.lives', status.lives.toString()],
      ['santa.skill', t('santa.skillValue', { level: status.skill })],
      ['santa.presents', status.presents.toString()],
      ['santa.newLives', midnight],
      ['santa.ends', lastDay],
    ];
    this.#facts.replaceChildren(...facts.flatMap(([key, value]) => [make('dt', t(key)), make('dd', value)]));
    this.#board.replaceChildren(santaTable(status.board));
    this.#allow(!none);
  }

  #allow(play: boolean): void {
    for (const button of this.#play) button.disabled = !play;
  }
}
