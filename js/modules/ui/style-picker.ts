/**
 * The style choice in Settings (prompt pack Stage 8): one radio button per
 * presentation style, in display order. A style above the player's tier
 * is disabled and keeps its unlock condition beside it as text, tied to
 * the button with `aria-describedby`; the condition hides once the style
 * is unlocked. Arrow keys move between the styles the player may use.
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
  readonly #radios: ReadonlyMap<VisualStyleId, HTMLInputElement>;

  constructor(options: StylePickerOptions) {
    this.#o = options;
    this.#radios = new Map(VISUAL_STYLE_IDS.map((style) => [style, byId(`set-style-${style}`, HTMLInputElement)]));
    for (const [style, radio] of this.#radios) {
      radio.addEventListener('change', () => {
        if (radio.checked) this.#o.choose(style);
      });
    }
  }

  render(): void {
    const current = this.#o.current();
    const allowed = this.#o.allowed();
    for (const [style, radio] of this.#radios) {
      const open = allowed.includes(style);
      radio.disabled = !open;
      radio.checked = style === current;
      const lock = document.getElementById(`set-style-${style}-lock`);
      if (lock !== null) lock.hidden = open;
    }
  }
}
