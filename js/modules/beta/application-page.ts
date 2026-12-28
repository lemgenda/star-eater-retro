/**
 * The application page: collects the form, sends it, and shows what follows,
 * also for the links of the emails (`#confirm=` and `#withdraw=`). All texts
 * stand in the page itself, once per language.
 */
import { betaStepSchema, type BetaStep } from '../../../shared/beta-contract.ts';
import { COUNTRY_CODES } from '../../../shared/countries.ts';
import { AccountsError, type ApiTransport } from '../accounts/api-transport.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { byId } from '../ui/dom.ts';
import { CardSteps } from './card-steps.ts';

type State = BetaStep | 'form' | 'withdraw' | 'linkInvalid';
type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

const isField = (node: Element): node is Field =>
  node instanceof HTMLInputElement || node instanceof HTMLSelectElement || node instanceof HTMLTextAreaElement;

/** The form as the server takes it; what does not fit is for the server's own check. */
function answersOf(form: HTMLFormElement): Record<string, unknown> {
  const data = new FormData(form);
  const text = (name: string): string => {
    const value = data.get(name);
    return typeof value === 'string' ? value : '';
  };
  return {
    ...Object.fromEntries(['email', 'nickname', 'ageGroup', 'country', 'locale', 'plays', 'hours', 'tested', 'games', 'reason'].map((name) => [name, text(name)])),
    ...Object.fromEntries(['devices', 'browsers', 'controls'].map((name) => [name, data.getAll(`${name}[]`)])),
    ...Object.fromEntries(['age18', 'consent', 'recordings', 'privacy'].map((name) => [name, data.has(name)])),
    gender: text('gender') === '' ? null : text('gender'),
    skill: Number(text('skill')),
  };
}

export class ApplicationPage {
  readonly #api: Pick<ApiTransport, 'request'> | null;
  readonly #form = byId('beta-form', HTMLFormElement);
  readonly #messages = [...byId('beta-message', HTMLElement).querySelectorAll<HTMLElement>('[data-message]')];
  /** The secret of the link this page was opened with. */
  #token = '';

  /** `api` is null on a copy of the site without a server. */
  constructor(api: Pick<ApiTransport, 'request'> | null) {
    this.#api = api;
    this.#listCountries();
    new CardSteps((card) => this.#complete(card));
    this.#form.addEventListener('change', () => {
      this.#checkTicks();
    });
    this.#checkTicks();
    this.#onSubmit(this.#form, () => this.#send('/beta/applications', answersOf(this.#form)));
    this.#onSubmit(byId('beta-rename', HTMLFormElement), () =>
      this.#send('/beta/applications/confirm', { token: this.#token, nickname: byId('beta-other', HTMLInputElement).value }));
    this.#onSubmit(byId('beta-withdraw', HTMLFormElement), () => this.#send('/beta/applications/withdraw', { token: this.#token }));
    byId('beta-again', HTMLButtonElement).addEventListener('click', () => {
      this.#show('form');
    });
  }

  /** Start with what the address asks for. */
  async open(hash: string): Promise<void> {
    const link = /^#(confirm|withdraw)=([A-Za-z0-9_-]{43})$/.exec(hash);
    if (link === null) return;
    this.#token = link[2] ?? '';
    if (link[1] === 'withdraw') this.#show('withdraw');
    else await this.#run(() => this.#send('/beta/applications/confirm', { token: this.#token }));
  }

  #listCountries(): void {
    const locale = document.documentElement.lang;
    const names = new Intl.DisplayNames([locale], { type: 'region' });
    const countries = COUNTRY_CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) => a.name.localeCompare(b.name, locale));
    byId('beta-country', HTMLSelectElement).append(...countries.map(({ code, name }) => new Option(name, code)));
  }

  /** A group of ticks needs one of them; its first box carries the browser's message. */
  #checkTicks(): void {
    for (const group of this.#form.querySelectorAll('[data-some]')) {
      const boxes = [...group.querySelectorAll('input')];
      boxes[0]?.setCustomValidity(boxes.some((box) => box.checked) ? '' : this.#form.dataset['pick'] ?? '');
    }
  }

  #complete(card: HTMLElement): boolean {
    return [...card.querySelectorAll('input, select, textarea')].filter(isField).every((field) => field.reportValidity());
  }

  #onSubmit(form: HTMLFormElement, action: () => Promise<void>): void {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      detach(this.#run(action, form), 'beta.submitRejected');
    });
  }

  async #send(path: string, body: unknown): Promise<void> {
    if (this.#api === null) throw new AccountsError('offline');
    this.#show((await this.#api.request(path, betaStepSchema, body)).next);
  }

  async #run(action: () => Promise<void>, form?: HTMLFormElement): Promise<void> {
    const buttons = [...(form?.querySelectorAll('button') ?? [])];
    for (const button of buttons) button.disabled = true;
    this.#say(null);
    try {
      await action();
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      logger.info('beta.refused', errorContext(error));
      if (error.code === 'linkInvalid') this.#show('linkInvalid');
      else this.#say(error.code);
    } finally {
      for (const button of buttons) button.disabled = false;
    }
  }

  #say(code: string | null): void {
    const known = this.#messages.some((m) => m.dataset['message'] === code) ? code : 'other';
    for (const message of this.#messages) message.hidden = code === null || message.dataset['message'] !== known;
  }

  #show(state: State): void {
    this.#say(null);
    this.#form.hidden = state !== 'form';
    for (const node of document.querySelectorAll<HTMLElement>('[data-state]')) {
      node.hidden = node.dataset['state'] !== state;
      if (!node.hidden) (node.querySelector<HTMLElement>('input') ?? node).focus();
    }
  }
}
