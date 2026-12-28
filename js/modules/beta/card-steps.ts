/** The cards of the form on a phone: slide them, or use Back and Next. */
import { byId, setText } from '../ui/dom.ts';

export class CardSteps {
  readonly #form = byId('beta-form', HTMLFormElement);
  readonly #track = byId('beta-track', HTMLElement);
  readonly #next = byId('beta-next', HTMLButtonElement);
  readonly #count = byId('beta-count', HTMLElement);
  readonly #cards = [...this.#track.querySelectorAll<HTMLElement>('.beta-card')];

  /** `complete` asks for what is missing on a card; false keeps the player there. */
  constructor(complete: (card: HTMLElement) => boolean) {
    this.#track.addEventListener('scroll', () => {
      this.#show();
    });
    this.#next.addEventListener('click', () => {
      const card = this.#cards[this.#at];
      if (card !== undefined && complete(card)) this.#go(1);
    });
    byId('beta-back', HTMLButtonElement).addEventListener('click', () => {
      this.#go(-1);
    });
    this.#show();
  }

  get #at(): number {
    const width = this.#track.clientWidth;
    return width === 0 ? 0 : Math.min(this.#cards.length - 1, Math.round(this.#track.scrollLeft / width));
  }

  #go(by: number): void {
    this.#track.scrollBy({ left: by * this.#track.clientWidth, behavior: 'smooth' });
  }

  #show(): void {
    const at = this.#at;
    this.#form.toggleAttribute('data-first', at === 0);
    this.#form.toggleAttribute('data-end', at === this.#cards.length - 1);
    setText(this.#next, (at === 0 ? this.#next.dataset['start'] : this.#next.dataset['next']) ?? '');
    const text = this.#count.dataset['text'] ?? '';
    setText(this.#count, text.replace('{n}', String(at + 1)).replace('{all}', String(this.#cards.length)));
  }
}
