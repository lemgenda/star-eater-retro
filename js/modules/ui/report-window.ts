/** "Report a problem" in the pause window of a beta tester: what is wrong, and where it happened. */
import { REPORT_KINDS, REPORT_TEXT_MAX, REPORT_TEXT_MIN, type ReportPlace } from '../../../shared/tester-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { TesterApi } from '../accounts/tester-api.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';

export interface ReportWindowOptions {
  readonly modals: Pick<ModalController, 'open'>;
  /** Null for everyone but beta testers. */
  readonly api: () => Pick<TesterApi, 'report'> | null;
  /** Where the paused run is; null without one. */
  readonly place: () => ReportPlace | null;
  /** Which pictures help now, and where to put them. */
  readonly wishes: () => readonly HTMLElement[];
}

export class ReportWindow {
  readonly #o: ReportWindowOptions;
  readonly #dialog = byId('dlg-report', HTMLDialogElement);
  readonly #button = byId('pause-report', HTMLButtonElement);
  readonly #form = byId('report-form', HTMLFormElement);
  readonly #kind = byId('report-kind', HTMLSelectElement);
  readonly #text = byId('report-text', HTMLTextAreaElement);
  readonly #where = byId('report-where', HTMLElement);
  readonly #status = byId('report-status', HTMLElement);
  readonly #send = byId('report-send', HTMLButtonElement);

  constructor(options: ReportWindowOptions) {
    this.#o = options;
    this.#text.maxLength = REPORT_TEXT_MAX;
    this.#button.addEventListener('click', () => {
      this.open();
    });
    this.#form.addEventListener('submit', (event) => {
      event.preventDefault();
      detach(this.#submit(), 'reports.sendRejected');
    });
  }

  /** The pause window opens: only testers see the button. */
  sync(): void {
    this.#button.hidden = this.#o.api() === null;
  }

  open(): void {
    const place = this.#o.place();
    if (place === null) return;
    setText(this.#status, '');
    setText(this.#where, t('report.where', { level: place.level, version: place.version, screen: place.screen }));
    byId('report-pictures', HTMLElement).replaceChildren(...this.#o.wishes());
    detach(this.#o.modals.open(this.#dialog, { dismissable: true }), 'reports.dialogRejected');
  }

  async #submit(): Promise<void> {
    const place = this.#o.place();
    const api = this.#o.api();
    const text = this.#text.value.trim();
    const kind = REPORT_KINDS.find((name) => name === this.#kind.value);
    if (place === null || api === null || kind === undefined) return;
    if (text.length < REPORT_TEXT_MIN) {
      setText(this.#status, t('report.short'));
      this.#text.focus();
      return;
    }
    this.#send.disabled = true;
    try {
      await api.report({ kind, text, place });
      this.#text.value = '';
      setText(this.#status, t('report.sent'));
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      // The words stay in the field, to send again.
      logger.warning('reports.sendFailed', errorContext(error));
      setText(this.#status, t('report.failed'));
    } finally {
      this.#send.disabled = false;
    }
  }
}
