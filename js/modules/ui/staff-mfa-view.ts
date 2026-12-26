/**
 * The second-factor part of the staff panel (decision 6): enrol an
 * authenticator app, show the recovery codes once, or unlock this session
 * with a code. Calls `onUnlocked` when staff tools may open.
 */
import { AccountsError } from '../accounts/api-transport.ts';
import type { StaffApi } from '../accounts/staff-api.ts';
import { errorContext, logger } from '../core/logger.ts';
import { authErrorText } from './auth-dialogs.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';

const SIX_DIGITS = /^\d{6}$/;

export class StaffMfaView {
  readonly #api: StaffApi;
  readonly #onUnlocked: () => void;
  readonly #enrol = byId('mfa-enrol-form', HTMLFormElement);
  readonly #confirm = byId('mfa-confirm-form', HTMLFormElement);
  readonly #verify = byId('mfa-verify-form', HTMLFormElement);
  readonly #recovery = byId('mfa-recovery', HTMLElement);
  readonly #error = byId('mfa-error', HTMLElement);
  /** Each step's submit button sits in the bottom row of the page. */
  readonly #submits = new Map<HTMLElement, HTMLButtonElement>([
    [this.#enrol, byId('mfa-enrol-submit', HTMLButtonElement)],
    [this.#confirm, byId('mfa-confirm-submit', HTMLButtonElement)],
    [this.#verify, byId('mfa-verify-submit', HTMLButtonElement)],
  ]);

  constructor(api: StaffApi, onUnlocked: () => void) {
    this.#api = api;
    this.#onUnlocked = onUnlocked;
    this.#on(this.#enrol, async () => {
      const input = byId('mfa-password', HTMLInputElement);
      const { secret, uri } = await this.#api.enrol(input.value);
      input.value = '';
      setText(byId('mfa-secret', HTMLElement), secret.replace(/(.{4})/g, '$1 ').trim());
      byId('mfa-uri', HTMLAnchorElement).href = uri;
      this.#show(this.#confirm);
    });
    this.#on(this.#confirm, async () => {
      const input = byId('mfa-confirm-code', HTMLInputElement);
      const codes = await this.#api.confirm(input.value);
      input.value = '';
      const list = byId('mfa-recovery-list', HTMLUListElement);
      list.replaceChildren(
        ...codes.map((code) => {
          const item = document.createElement('li');
          const text = document.createElement('code');
          setText(text, code);
          item.append(text);
          return item;
        }),
      );
      this.#show(this.#recovery);
      this.#onUnlocked();
    });
    this.#on(this.#verify, async () => {
      const input = byId('mfa-verify-code', HTMLInputElement);
      const value = input.value.replace(/\s/g, '');
      await this.#api.verify(SIX_DIGITS.test(value) ? { code: value } : { recoveryCode: value });
      input.value = '';
      this.#hide();
      this.#onUnlocked();
    });
  }

  /** Show the right step; resolves true when this session is already unlocked. */
  async refresh(): Promise<boolean> {
    setText(this.#error, '');
    const status = await this.#api.mfaStatus();
    if (status.state === 'enrolled' && status.verified) {
      this.#hide();
      return true;
    }
    this.#show(status.state === 'enrolled' ? this.#verify : this.#enrol);
    return false;
  }

  #show(part: HTMLElement): void {
    for (const p of [this.#enrol, this.#confirm, this.#verify, this.#recovery]) p.hidden = p !== part;
    for (const [form, button] of this.#submits) button.hidden = form !== part;
  }

  #hide(): void {
    for (const part of [this.#enrol, this.#confirm, this.#verify, this.#recovery, ...this.#submits.values()]) part.hidden = true;
  }

  /** Whether the recovery codes are on show: they never come back, so their page stays until the window closes. */
  get showsCodes(): boolean {
    return !this.#recovery.hidden;
  }

  #on(form: HTMLFormElement, action: () => Promise<void>): void {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      setText(this.#error, '');
      action().catch((error: unknown) => {
        if (!(error instanceof AccountsError)) logger.error('staff.mfaFailed', errorContext(error));
        const wrong = error instanceof AccountsError && error.code === 'unauthorized';
        setText(this.#error, wrong ? t('mfa.wrong') : authErrorText(error));
      });
    });
  }
}
