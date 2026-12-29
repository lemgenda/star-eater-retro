/**
 * The sound switches outside the settings: all sound in the HUD and on the
 * console of the start screen, and the music alone on that console.
 */
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import type { Settings } from '../persistence/settings.ts';
import { byId } from './dom.ts';
import { t } from './i18n.ts';
import { setHudIcon } from './modern-hud-icons.ts';

type Mutes = Pick<Settings, 'muted' | 'musicMuted'>;

export interface MuteButtonsOptions {
  readonly get: () => Mutes;
  readonly change: (next: Partial<Mutes>) => void;
}

export class MuteButtons {
  readonly #hud = byId('btn-mute', HTMLButtonElement);
  readonly #icon = byId('mute-icon', HTMLImageElement);
  readonly #all = byId('console-mute-all', HTMLButtonElement);
  readonly #music = byId('console-mute-music', HTMLButtonElement);
  readonly #options: MuteButtonsOptions;

  constructor(options: MuteButtonsOptions) {
    this.#options = options;
    for (const button of [this.#hud, this.#all]) {
      button.addEventListener('click', () => {
        this.toggle();
      });
    }
    this.#music.addEventListener('click', () => {
      options.change({ musicMuted: !options.get().musicMuted });
    });
  }

  /** All sound, on or off; also by key. */
  toggle(): void {
    this.#options.change({ muted: !this.#options.get().muted });
  }

  show({ muted, musicMuted }: Mutes, style: VisualStyleId): void {
    for (const button of [this.#hud, this.#all]) button.setAttribute('aria-pressed', String(muted));
    this.#music.setAttribute('aria-pressed', String(musicMuted));
    this.#hud.setAttribute('aria-label', t(muted ? 'hud.unmute' : 'hud.mute'));
    setHudIcon(this.#icon, muted ? 'hud-controls-sound-off.svg' : 'hud-controls-sound-on.svg', style);
  }
}
