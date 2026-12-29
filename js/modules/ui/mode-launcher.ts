/**
 * From a game mode on the console to a run. With nothing to decide the run
 * starts at once; a run in progress or a saved game asks first, and a phone
 * always does (owner, 2026-12-26). Survival also needs an account
 * (survival-gate.ts) and, before the campaign is finished, the player's word
 * that it starts without the bonus perk (spec 20.2).
 */
import { detach } from '../core/detach.ts';
import { loadEndlessRun, resetEndlessRun } from '../endless/endless-run.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import type { SaveState } from '../saves/save-writer.ts';
import type { GameMode } from '../world/types.ts';
import type { ChoicePopup } from './choice-popup.ts';
import { byId } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';
import { manualSaves, RUN_CHOICES, saveChoices, startOptions } from './start-options.ts';
import type { SurvivalGate } from './survival-gate.ts';

export interface ModeLauncherOptions {
  readonly storage: StoragePort;
  readonly modals: Pick<ModalController, 'open' | 'close'>;
  readonly popup: Pick<ChoicePopup, 'ask'>;
  /** The start screen, closed with the choice: a mode, or a save slot. */
  readonly intro: HTMLDialogElement;
  readonly gate: Pick<SurvivalGate, 'closed' | 'prompt'>;
  readonly saves: () => SaveState;
  readonly campaignFinished: () => boolean;
  readonly phone: () => boolean;
  /** False while the pilot's name cannot be used; the start screen says why. */
  readonly ready: () => boolean;
  /** Difficulty settings or a ship are under test: Survival starts at once and leaves the stored run alone. */
  readonly testing: () => boolean;
}

export class ModeLauncher {
  readonly #o: ModeLauncherOptions;
  readonly #assist = byId('intro-assist', HTMLInputElement);
  readonly #popupAssist = byId('choice-assist-on', HTMLInputElement);
  readonly #optOut = byId('dlg-opt-out', HTMLDialogElement);
  /** The player chose to skip the campaign on this page: asked once, also across a sign-in. */
  #optedOut = false;

  constructor(options: ModeLauncherOptions) {
    this.#o = options;
  }

  /** The two buttons on the console, and one assist mode in both windows. */
  wire(): void {
    this.#popupAssist.addEventListener('change', () => {
      this.#assist.checked = this.#popupAssist.checked;
    });
    for (const [id, mode] of [['intro-start', 'campaign'], ['intro-endless', 'endless']] as const) {
      byId(id, HTMLButtonElement).addEventListener('click', () => {
        detach(this.choose(mode), 'start.chooseRejected');
      });
    }
  }

  async choose(mode: GameMode): Promise<void> {
    if (!this.#o.ready()) return;
    if (mode === 'endless' && this.#o.testing()) {
      this.#o.modals.close(this.#o.intro, mode);
      return;
    }
    if (mode === 'endless' && !(await this.#mayPlaySurvival())) return;
    const choice = await this.#ask(mode);
    if (choice === null) return;
    if (choice === RUN_CHOICES.fresh && mode === 'endless') resetEndlessRun(this.#o.storage);
    const isMode = choice === RUN_CHOICES.fresh || choice === RUN_CHOICES.resume;
    this.#o.modals.close(this.#o.intro, isMode ? mode : choice);
  }

  async #mayPlaySurvival(): Promise<boolean> {
    const skips = !this.#o.campaignFinished() && loadEndlessRun(this.#o.storage) === null;
    if (skips && !this.#optedOut) {
      if ((await this.#o.modals.open(this.#optOut, { dismissable: true })) !== 'confirm') return false;
      this.#optedOut = true;
    }
    if (!this.#o.gate.closed) return true;
    this.#o.gate.prompt();
    return false;
  }

  async #ask(mode: GameMode): Promise<string | null> {
    const { saves, tokens } = this.#o.saves();
    const choices = startOptions(mode, { storedLevel: loadEndlessRun(this.#o.storage)?.level ?? null, saves, tokens });
    if (choices.length === 1 && !this.#o.phone()) return RUN_CHOICES.fresh;
    const title = t(mode === 'endless' ? 'mode.survival' : 'mode.campaign');
    this.#popupAssist.checked = this.#assist.checked;
    let chosen: string | undefined;
    for (;;) {
      const choice = await this.#o.popup.ask({ title, choices, ...(chosen === undefined ? {} : { chosen }) });
      if (choice !== RUN_CHOICES.load) return choice;
      chosen = choice;
      const saved = manualSaves(saves, mode).toSorted((a, b) => b.savedAt - a.savedAt);
      const only = saved.length === 1 ? saved[0] : undefined;
      if (only !== undefined) return only.slot;
      const slot = await this.#o.popup.ask({ title: t('start.savedGames'), choices: saveChoices(saved) });
      if (slot !== null) return slot;
    }
  }
}
