/**
 * Tokens as gifts, on a player's page in Staff tools (owner, 2026-12-27):
 * admins only, one at a time, and none of a kind the player holds the most of.
 */
import { ACCOUNT_TOKEN_MAX, ACCOUNT_TOKENS, type AccountToken, type AccountTokens } from '../../../shared/account-tokens.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { ItemPictures } from './item-pictures.ts';

const NAMES = { save: 'item.saveToken', load: 'item.loadToken', nickname: 'item.nickToken', pilot: 'item.pilotToken' } as const satisfies Record<AccountToken, string>;

export const tokenName = (token: AccountToken): string => t(NAMES[token]);

export class StaffGiftView {
  readonly #page = byId('staff-gift-page', HTMLElement);
  readonly #open = byId('staff-gift-open', HTMLButtonElement);
  readonly #pictures: Pick<ItemPictures, 'draw'>;

  constructor(pictures: Pick<ItemPictures, 'draw'>, give: (token: AccountToken) => void) {
    this.#pictures = pictures;
    this.#open.addEventListener('click', () => {
      setText(byId('staff-gift-error', HTMLElement), '');
    });
    for (const token of ACCOUNT_TOKENS) {
      this.#part(token, 'button', HTMLButtonElement).addEventListener('click', () => {
        give(token);
      });
    }
  }

  /** The player on show; `tokens` is null when none may be given. */
  show(name: string, tokens: AccountTokens | null): void {
    this.#open.hidden = tokens === null;
    if (tokens === null) return;
    setText(byId('staff-gift-title', HTMLElement), name);
    for (const token of ACCOUNT_TOKENS) {
      const max = ACCOUNT_TOKEN_MAX[token];
      setText(this.#part(token, '.locker-count', HTMLElement), t('locker.count', { count: tokens[token], max }));
      const button = this.#part(token, 'button', HTMLButtonElement);
      const used = button === document.activeElement;
      button.disabled = tokens[token] >= max;
      // A switched-off button loses the keyboard.
      if (used && button.disabled) this.#page.querySelector<HTMLElement>('[data-back]')?.focus();
    }
    this.#pictures.draw(this.#page);
  }

  #part<T extends HTMLElement>(token: AccountToken, selector: string, type: abstract new () => T): T {
    const part = this.#page.querySelector(`[data-token="${token}"] ${selector}`);
    if (!(part instanceof type)) throw new Error(`No gift for "${token}"`);
    return part;
  }
}
