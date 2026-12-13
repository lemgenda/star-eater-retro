/**
 * Admin warp: the warp key pauses a warp run and asks for a level to jump
 * to. The session itself refuses a jump outside a warp run.
 */
import type { GameSession } from '../app/game-session.ts';
import type { AudioPort } from '../audio/audio-port.ts';
import { byId } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';

export interface WarpPromptOptions {
  readonly modals: ModalController;
  readonly session: Pick<GameSession, 'state' | 'pause' | 'resume' | 'jumpToLevel'>;
  readonly audio: Pick<AudioPort, 'setPaused'>;
  readonly say: (message: string) => void;
}

export class WarpPrompt {
  /** Set per run: only warp runs open the prompt. */
  enabled = false;
  readonly #o: WarpPromptOptions;
  readonly #dialog = byId('dlg-warp', HTMLDialogElement);
  readonly #level = byId('warp-level', HTMLInputElement);

  constructor(options: WarpPromptOptions) {
    this.#o = options;
  }

  async open(): Promise<void> {
    const { session, audio, modals } = this.#o;
    if (!this.enabled || session.state !== 'playing') return;
    session.pause();
    audio.setPaused(true);
    this.#level.value = '';
    const choice = await modals.open(this.#dialog, { dismissable: true });
    audio.setPaused(false);
    session.resume();
    if (choice !== 'warp') return;
    const level = this.#level.valueAsNumber;
    if (session.jumpToLevel(level)) this.#o.say(t('admin.jumped', { level }));
    else this.#o.say(t('warp.refused', { level: this.#level.value }));
  }
}
