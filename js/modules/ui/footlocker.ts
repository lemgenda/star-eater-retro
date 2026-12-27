/**
 * The Footlocker in the Profile (docs/implementation-plan.md, Section 3.6):
 * the tokens of the account, how many of each and what they do. A token that
 * is used on the page Pilot leads there.
 */
import { ACCOUNT_TOKEN_MAX, ACCOUNT_TOKENS, type AccountToken, type AccountTokens } from '../../../shared/account-tokens.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { ItemPictures } from './item-pictures.ts';

export class Footlocker {
  readonly #page = byId('profile-locker', HTMLElement);
  readonly #tab = byId('profile-tab-locker', HTMLButtonElement);
  readonly #pictures: Pick<ItemPictures, 'draw'>;

  constructor(pictures: Pick<ItemPictures, 'draw'>) {
    this.#pictures = pictures;
  }

  /** The tokens of a loaded profile; without them, from an older server, the page stays away. */
  show(tokens: AccountTokens | null): void {
    this.#tab.hidden = tokens === null;
    if (tokens === null) return;
    for (const token of ACCOUNT_TOKENS) this.count(token, tokens[token]);
    this.render();
  }

  /** `held` tokens of one kind are left. */
  count(token: AccountToken, held: number): void {
    const row = this.#page.querySelector<HTMLElement>(`[data-token="${token}"]`);
    if (row === null) throw new Error(`The Footlocker has no place for "${token}"`);
    row.classList.toggle('is-none', held === 0);
    const amount = row.querySelector<HTMLElement>('.locker-count');
    if (amount !== null) setText(amount, t('locker.count', { count: held, max: ACCOUNT_TOKEN_MAX[token] }));
    const use = row.querySelector('button');
    if (use !== null) use.hidden = held === 0;
  }

  /** Draw the tokens in the style on show. */
  render(): void {
    this.#pictures.draw(this.#page);
  }
}
