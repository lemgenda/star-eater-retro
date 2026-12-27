/**
 * The Footlocker in the Profile (docs/implementation-plan.md, Section 3.6):
 * the tokens of the account, how many of each and what they do. A token that
 * is used on the page Pilot leads there.
 */
import { NICK_TOKEN_MAX, type Profile } from '../../../shared/accounts-contract.ts';
import { TOKEN_MAX } from '../../../shared/progress-contract.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { ItemPictures } from './item-pictures.ts';

type Tokens = NonNullable<Profile['tokens']>;
type Token = keyof Tokens;

const MOST: Readonly<Record<Token, number>> = { ...TOKEN_MAX, nickname: NICK_TOKEN_MAX };

export class Footlocker {
  readonly #page = byId('profile-locker', HTMLElement);
  readonly #tab = byId('profile-tab-locker', HTMLButtonElement);
  readonly #pictures: Pick<ItemPictures, 'draw'>;

  constructor(pictures: Pick<ItemPictures, 'draw'>) {
    this.#pictures = pictures;
  }

  /** The tokens of a loaded profile; without them, from an older server, the page stays away. */
  show(tokens: Tokens | null): void {
    this.#tab.hidden = tokens === null;
    if (tokens === null) return;
    for (const token of ['save', 'load', 'nickname', 'pilot'] as const) this.count(token, tokens[token]);
    this.render();
  }

  /** `held` tokens of one kind are left. */
  count(token: Token, held: number): void {
    const row = this.#page.querySelector<HTMLElement>(`[data-token="${token}"]`);
    if (row === null) throw new Error(`The Footlocker has no place for "${token}"`);
    row.classList.toggle('is-none', held === 0);
    const amount = row.querySelector<HTMLElement>('.locker-count');
    if (amount !== null) setText(amount, t('locker.count', { count: held, max: MOST[token] }));
    const use = row.querySelector('button');
    if (use !== null) use.hidden = held === 0;
  }

  /** Draw the tokens in the style on show. */
  render(): void {
    this.#pictures.draw(this.#page);
  }
}
