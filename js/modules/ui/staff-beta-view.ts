/**
 * Applications for the beta test in Staff tools: the lists, one application,
 * and the decision with its question. Admins only.
 */
import { BETA_LISTS, BETA_SKILL_MAX, type BetaDecision, type BetaDetail, type BetaRow } from '../../../shared/beta-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { StaffApi } from '../accounts/staff-api.ts';
import { byId, make, setText } from './dom.ts';
import type { HoloPages } from './holo/holo-pages.ts';
import { getLocale, t } from './i18n.ts';

type Api = Pick<StaffApi, 'applications' | 'application' | 'decideApplication' | 'mailApplication'>;
/** Runs an action and writes what went wrong into the line with this id. */
type Guard = (errorId: string, action: () => Promise<void>) => void;

const joined = (parts: readonly string[]): string => new Intl.ListFormat(getLocale(), { type: 'conjunction' }).format(parts);
const nameOf = (type: 'region' | 'language', code: string): string => new Intl.DisplayNames([getLocale()], { type }).of(code) ?? code;
const devicesOf = (row: BetaRow): string => joined(row.devices.map((device) => t(`beta.device.${device}`)));
const button = (id: string): HTMLButtonElement => byId(id, HTMLButtonElement);
const write = (id: string, text: string): void => {
  setText(byId(id, HTMLElement), text);
};
/** A line that is no error. */
const good = (id: string, text: string): void => {
  byId(id, HTMLElement).dataset['ok'] = 'true';
  write(id, text);
};

export class StaffBetaView {
  readonly #api: Api;
  readonly #pages: Pick<HoloPages, 'enter' | 'leave'>;
  readonly #guard: Guard;
  readonly #picker = byId('staff-beta-list', HTMLSelectElement);
  readonly #rows = byId('staff-beta-rows', HTMLUListElement);
  #current: BetaDetail | null = null;
  /** What the question on show would do. */
  #asked: BetaDecision = 'accept';

  constructor(api: Api, pages: Pick<HoloPages, 'enter' | 'leave'>, guard: Guard) {
    this.#api = api;
    this.#pages = pages;
    this.#guard = guard;
    this.#picker.addEventListener('change', () => {
      this.load();
    });
    for (const decision of ['accept', 'reject'] as const) {
      button(`staff-beta-${decision}`).addEventListener('click', (event) => {
        this.#ask(decision, event.currentTarget);
      });
    }
    button('staff-beta-wait').addEventListener('click', () => {
      guard('staff-beta-detail-error', () => this.#decide('wait'));
    });
    button('staff-beta-mail').addEventListener('click', () => {
      guard('staff-beta-detail-error', async () => {
        this.#show(await this.#api.mailApplication(this.#open.id));
      });
    });
    byId('staff-beta-form', HTMLFormElement).addEventListener('submit', (event) => {
      event.preventDefault();
      guard('staff-beta-confirm-error', async () => {
        await this.#decide(this.#asked);
        this.#pages.leave('staff-beta-confirm', 'staff-beta-detail');
      });
    });
  }

  /** Bring the list that is picked. */
  load(): void {
    this.#guard('staff-beta-error', () => this.#list());
  }

  get #open(): BetaDetail {
    if (this.#current === null) throw new AccountsError('notFound');
    return this.#current;
  }

  async #list(): Promise<void> {
    const list = BETA_LISTS.find((name) => name === this.#picker.value) ?? 'new';
    const { applications, counts } = await this.#api.applications(list);
    // Another list was picked while this one was on its way.
    if (this.#picker.value !== list) return;
    for (const [i, name] of BETA_LISTS.entries()) {
      const option = this.#picker.options[i];
      if (option !== undefined) setText(option, `${t(`beta.list.${name}`)} (${String(counts[name])})`);
    }
    this.#rows.dataset['shows'] = list;
    this.#rows.replaceChildren(...applications.map((row) => this.#row(row)));
    if (applications.length === 0) good('staff-beta-error', t('beta.none'));
  }

  #row(row: BetaRow): HTMLLIElement {
    const pick = document.createElement('button');
    pick.type = 'button';
    pick.className = 'holo-go';
    pick.append(make('span', row.nickname), make('small', t('beta.row', { devices: devicesOf(row), skill: row.skill, hours: row.hours })));
    pick.addEventListener('click', () => {
      this.#guard('staff-beta-error', async () => {
        this.#show(await this.#api.application(row.id));
        write('staff-beta-detail-error', '');
        this.#pages.enter('staff-beta-detail', pick);
      });
    });
    const item = document.createElement('li');
    item.append(pick);
    return item;
  }

  #show(detail: BetaDetail): void {
    this.#current = detail;
    const date = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'long' }).format(new Date(detail.confirmedAt));
    write('staff-beta-name', detail.nickname);
    write('staff-beta-from', t('beta.applied', { date, country: nameOf('region', detail.country), language: nameOf('language', detail.locale) }));
    write('staff-beta-gear', t('beta.gear', {
      devices: devicesOf(detail),
      browsers: joined(detail.browsers.map((browser) => t(`beta.browser.${browser}`))),
      controls: joined(detail.controls.map((control) => t(`beta.control.${control}`))),
    }));
    write('staff-beta-habits', [
      t(`beta.plays.${detail.plays}`),
      t('beta.habits', { hours: detail.hours, skill: detail.skill, max: BETA_SKILL_MAX }),
      t(`beta.tested.${detail.tested}`),
    ].join(' '));
    write('staff-beta-games', detail.games === '' ? '' : t('beta.likes', { games: detail.games }));
    write('staff-beta-reason', detail.reason === '' ? '' : `"${detail.reason}"`);
    write('staff-beta-state', this.#stateOf(detail));
    const open = detail.status === 'new' || detail.status === 'waiting';
    button('staff-beta-accept').hidden = !open;
    button('staff-beta-reject').hidden = !open;
    button('staff-beta-wait').hidden = detail.status !== 'new';
    button('staff-beta-mail').hidden = open;
  }

  #stateOf(detail: BetaDetail): string {
    const parts: string[] = [];
    if (detail.ageGroup !== null) parts.push(t('beta.about', { age: detail.ageGroup, gender: t(`beta.gender.${detail.gender ?? 'unsaid'}`) }));
    if (detail.hasAccount) parts.push(t('beta.hasAccount'));
    if (detail.mailed !== null) parts.push(t(detail.mailed ? 'beta.mailed' : 'beta.notMailed'));
    return parts.join(' ');
  }

  #ask(decision: 'accept' | 'reject', opener: EventTarget | null): void {
    const { nickname, hasAccount } = this.#open;
    this.#asked = decision;
    const accept = decision === 'accept';
    write('staff-beta-ask', t(accept ? 'beta.askAccept' : 'beta.askReject', { name: nickname }));
    write('staff-beta-what', t(accept ? (hasAccount ? 'beta.acceptAccount' : 'beta.acceptNew') : 'beta.rejectWhat'));
    write('staff-beta-send', t(accept ? 'beta.acceptSend' : 'beta.rejectSend'));
    write('staff-beta-confirm-error', '');
    if (opener instanceof HTMLElement) this.#pages.enter('staff-beta-confirm', opener);
  }

  async #decide(decision: BetaDecision): Promise<void> {
    this.#show(await this.#api.decideApplication(this.#open.id, decision));
    if (decision === 'wait') good('staff-beta-detail-error', t('beta.waits'));
    await this.#list();
  }
}
