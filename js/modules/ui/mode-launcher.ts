/**
 * From a game mode on the console to a run. With nothing to decide the run
 * starts at once; a run in progress or a saved game asks first, and a phone
 * always does (owner, 2026-12-26). Survival also needs an account
 * (survival-gate.ts) and, before the campaign is finished, the player's word
 * that it starts without the bonus perk (spec 20.2).
 */
import type { GameConfig } from '../config/game-config.ts';
import { detach } from '../core/detach.ts';
import { loadEndlessRun, resetEndlessRun, saveEndlessRun } from '../endless/endless-run.ts';
import type { StoragePort } from '../persistence/storage-port.ts';
import { atCheckpoint, type RunSnapshot } from '../saves/run-snapshot.ts';
import type { SaveState } from '../saves/save-writer.ts';
import type { Checkpoint, GameMode } from '../world/types.ts';
import type { ChoicePopup } from './choice-popup.ts';
import { byId } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';
import { LEMNET_CHOICE, manualSaves, RUN_CHOICES, saveChoices, startOptions } from './start-options.ts';
import type { SurvivalGate } from './survival-gate.ts';

export interface ModeLauncherOptions {
  readonly config: Pick<GameConfig, 'arsenal' | 'progression'>;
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
    const lemnet = byId('console-lemnet', HTMLButtonElement);
    lemnet.addEventListener('click', () => {
      if (lemnet.getAttribute('aria-disabled') !== 'true' && this.#o.ready()) this.#o.modals.close(this.#o.intro, LEMNET_CHOICE);
    });
  }

  /** LemNet is open to admins only while it is tested. */
  openLemnet(open: boolean): void {
    const button = byId('console-lemnet', HTMLButtonElement);
    const label = button.querySelector<HTMLElement>('.button-label');
    const key = open ? 'mode.lemnetOpen' : 'mode.lemnet';
    if (label === null || label.dataset['i18n'] === key) return;
    if (open) button.removeAttribute('aria-disabled');
    else button.setAttribute('aria-disabled', 'true');
    label.dataset['i18n'] = key;
    label.textContent = t(key);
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
    if (choice === RUN_CHOICES.checkpoint) this.#goBack();
    const isMode = choice === RUN_CHOICES.fresh || choice === RUN_CHOICES.resume || choice === RUN_CHOICES.checkpoint;
    this.#o.modals.close(this.#o.intro, isMode ? mode : choice);
  }

  /** The stored run stands at its latest checkpoint from now on. */
  #goBack(): void {
    const run = loadEndlessRun(this.#o.storage);
    if (run !== null) saveEndlessRun(this.#o.storage, atCheckpoint(this.#o.config, run));
  }

  /** The latest checkpoint, unless the run stands there or it is the start of Survival. */
  #checkpointOf(run: RunSnapshot | null): Checkpoint | null {
    const checkpoint = run?.checkpoint ?? null;
    if (checkpoint === null || checkpoint.level === run?.level) return null;
    return checkpoint.level > this.#o.config.progression.endless.startLevel ? checkpoint : null;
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
    const run = loadEndlessRun(this.#o.storage);
    const choices = startOptions(mode, { storedLevel: run?.level ?? null, checkpoint: this.#checkpointOf(run), saves, tokens });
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
