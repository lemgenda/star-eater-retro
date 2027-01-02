/** The window of a paused run: go on, save, settings or leave, beside what the run has reached so far. */
import type { GameSession } from '../app/game-session.ts';
import type { AudioPort } from '../audio/audio-port.ts';
import { detach } from '../core/detach.ts';
import type { World } from '../world/types.ts';
import { byId, make, setText } from './dom.ts';
import { t } from './i18n.ts';
import { formatNumber } from './numbers.ts';
import type { ModalController } from './modal-controller.ts';
import { slotNumber, type SaveSlotsView } from './save-slots-view.ts';
import { duration } from './stats-panel.ts';
import { ViewSliders, type ViewSlidersOptions } from './view-sliders.ts';

export interface PauseWindowOptions {
  readonly modals: ModalController;
  readonly session: Pick<GameSession, 'state' | 'world' | 'savePoint' | 'practice' | 'pause' | 'resume' | 'quitToTitle'>;
  readonly audio: Pick<AudioPort, 'setPaused'>;
  /** The saves of the account; null without an accounts server. */
  readonly slots: () => Pick<SaveSlotsView, 'renderSaveButton' | 'save'> | null;
  readonly muted: () => boolean;
  readonly mute: (muted: boolean) => void;
  /** The dimming of the background and the visibility of the touch controls. */
  readonly view: ViewSlidersOptions;
  /** The window is about to open. */
  readonly opening: () => void;
  readonly openSettings: () => void;
  readonly say: (message: string) => void;
  readonly backToTitle: () => Promise<void>;
}

/** The level, or the round of LemNet. */
export const reached = ({ run }: World): readonly [string, string] =>
  run.lemnet === null ? [t('hud.level'), formatNumber(run.level)] : [t('hud.round'), formatNumber(run.lemnet.round)];

/** What the run has reached: Survival counts the hull, every other mode counts lives. */
export function runFacts(world: World): readonly (readonly [string, string])[] {
  const { health, lives } = world.player;
  const { lemnet } = world.run;
  return [
    reached(world),
    [t('pause.time'), duration(world.run.playTime)],
    [t('hud.score'), formatNumber(world.run.score)],
    ...(lemnet === null ? [] : [[t('lemnet.admiral'), t(lemnet.admiral.trained ? 'lemnet.admiral.trained' : 'lemnet.admiral.rules')] as const]),
    health === null ? [t('hud.lives'), formatNumber(lives)] : [t('hud.hull'), `${formatNumber(Math.round((health.hull / health.hullMax) * 100))} %`],
  ];
}

export class PauseWindow {
  readonly #o: PauseWindowOptions;
  readonly #dialog = byId('dlg-pause', HTMLDialogElement);
  readonly #facts = byId('pause-facts', HTMLElement);
  readonly #saved = byId('pause-saved', HTMLElement);
  readonly #muted = byId('pause-muted', HTMLInputElement);
  readonly #sliders: ViewSliders;

  constructor(options: PauseWindowOptions) {
    this.#o = options;
    this.#sliders = new ViewSliders(this.#dialog, options.view);
    byId('pause-save', HTMLButtonElement).addEventListener('click', () => {
      detach(this.#save(), 'slots.saveRejected');
    });
    byId('pause-settings', HTMLButtonElement).addEventListener('click', options.openSettings);
    this.#muted.addEventListener('change', () => {
      options.mute(this.#muted.checked);
    });
    // The settings window over this one may have changed them.
    this.#dialog.addEventListener('focusin', () => {
      this.#showSettings();
    });
  }

  /** Pause a running game; nothing happens in any other state. */
  open(): void {
    const { session, audio, modals } = this.#o;
    if (session.state !== 'playing') return;
    this.#o.opening();
    this.#renderSave();
    this.#showSettings();
    const world = session.world;
    const testShip = world?.run.testShip ?? null;
    // Without this line the missing Save button looks like a fault.
    setText(this.#saved, testShip !== null ? t('pause.testShip', { level: testShip }) : session.world?.run.lemnet != null ? t('lemnet.practice') : session.practice ? t('pause.practice') : '');
    if (world !== null) this.#facts.replaceChildren(...runFacts(world).map(([name, value]) => {
      const pair = make('div');
      pair.append(make('dt', name), make('dd', value));
      return pair;
    }));
    session.pause();
    audio.setPaused(true);
    detach(modals.open(this.#dialog, { dismissable: true }).then((choice) => {
      audio.setPaused(false);
      if (choice === 'quit') this.#quit();
      else session.resume();
    }), 'pause.dialogRejected');
  }

  /** Leave the run for the cockpit, through the open window if there is one. */
  leave(): boolean {
    if (this.#dialog.open) this.#o.modals.close(this.#dialog, 'quit');
    else if (this.#o.session.state === 'playing') this.#quit();
    else return false;
    return true;
  }

  #showSettings(): void {
    this.#muted.checked = this.#o.muted();
    this.#sliders.render();
  }

  #quit(): void {
    this.#o.session.quitToTitle();
    detach(this.#o.backToTitle(), 'intro.showRejected');
  }

  #renderSave(): void {
    this.#o.slots()?.renderSaveButton(this.#o.session.savePoint !== null);
  }

  async #save(): Promise<void> {
    const point = this.#o.session.savePoint;
    const slots = this.#o.slots();
    if (point === null || slots === null) return;
    const slot = await slots.save(point);
    this.#renderSave();
    const words = slot === null ? '' : t('slots.saved', { slot: slotNumber(slot) });
    setText(this.#saved, words);
    if (words !== '') this.#o.say(words);
  }
}
