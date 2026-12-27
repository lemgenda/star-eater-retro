/** How to play: pages of rules, with each item as it looks in the style on show. */
import { byId } from './dom.ts';
import { HoloPages } from './holo/holo-pages.ts';
import type { ItemPictures } from './item-pictures.ts';

export class RulesModal {
  readonly dialog = byId('dlg-rules', HTMLDialogElement);
  readonly #pictures: Pick<ItemPictures, 'draw'>;

  constructor(pictures: Pick<ItemPictures, 'draw'>) {
    this.#pictures = pictures;
    new HoloPages(this.dialog);
  }

  /** Draw the items in the style on show; call it before the window opens. */
  render(): void {
    this.#pictures.draw(this.dialog);
  }
}
