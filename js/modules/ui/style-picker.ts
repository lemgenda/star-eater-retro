/**
 * The style choice in the profile: one option per presentation style, in
 * display order. A style above the player's tier is disabled, and the line
 * under the list says how to unlock it. Signed out there is no profile and
 * only Retro (shared/accounts-contract.ts).
 */
import { VISUAL_STYLE_IDS, type VisualStyleId } from '../../../shared/visual-styles.ts';
import { byId } from './dom.ts';

export interface StylePickerOptions {
  /** The style shown now. */
  current(): VisualStyleId;
  /** The styles this player may choose. */
  allowed(): readonly VisualStyleId[];
  choose(style: VisualStyleId): void;
}

export class StylePicker {
  readonly #o: StylePickerOptions;
  readonly #select = byId('profile-style', HTMLSelectElement);
  readonly #lock = byId('profile-style-lock', HTMLElement);

  constructor(options: StylePickerOptions) {
    this.#o = options;
    this.#select.addEventListener('change', () => {
      const style = VISUAL_STYLE_IDS.find((id) => id === this.#select.value);
      if (style !== undefined) this.#o.choose(style);
    });
  }

  render(): void {
    const allowed: readonly string[] = this.#o.allowed();
    for (const option of this.#select.options) option.disabled = !allowed.includes(option.value);
    this.#select.value = this.#o.current();
    this.#lock.hidden = allowed.includes('futuristic');
  }
}
