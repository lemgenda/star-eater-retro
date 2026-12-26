/**
 * The pilot name field on the title screen. A signed-in player flies under
 * the account's nickname, so the field shows it and cannot be edited; a
 * guest types a name, which settings keep for the next visit.
 */
import type { Me } from '../../../shared/accounts-contract.ts';
import { setText } from './dom.ts';
import { t } from './i18n.ts';

export interface IntroNameState {
  readonly value: string;
  readonly locked: boolean;
}

/** What the field shows: the account's nickname when there is one, else the saved guest name. */
export function introNameState(account: Me | null, savedName: string): IntroNameState {
  const nickname = account?.nickname ?? '';
  return nickname === '' ? { value: savedName, locked: false } : { value: nickname, locked: true };
}

export class IntroName {
  readonly #input: HTMLInputElement;
  readonly #hint: HTMLElement;
  readonly #account: () => Me | null;
  readonly #savedName: () => string;

  constructor(input: HTMLInputElement, hint: HTMLElement, account: () => Me | null, savedName: () => string) {
    this.#input = input;
    this.#hint = hint;
    this.#account = account;
    this.#savedName = savedName;
  }

  /** True while the name comes from the signed-in account. */
  get locked(): boolean {
    return introNameState(this.#account(), this.#savedName()).locked;
  }

  /** Shows the nickname or the saved guest name, and the matching hint. */
  sync(): void {
    const state = introNameState(this.#account(), this.#savedName());
    this.#input.value = state.value;
    this.#input.readOnly = state.locked;
    // Signed in, the greeting names the pilot; there is nothing to type.
    if (this.#input.parentElement !== null) this.#input.parentElement.hidden = state.locked;
    this.#input.setCustomValidity('');
    setText(this.#hint, t(state.locked ? 'intro.nameAccount' : 'intro.nameHint'));
  }
}
