/** What beta testers sent, in Staff tools: problem reports, and the counts of a survey. Admins only. */
import { surveyOf, type ReportListing, type ReportStatus, type Survey, type SurveyResults } from '../../../shared/tester-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { StaffApi } from '../accounts/staff-api.ts';
import { GAME_VERSION } from '../app/game-version.ts';
import { csvOf } from './csv.ts';
import { byId, make, setText } from './dom.ts';
import type { HoloPages } from './holo/holo-pages.ts';
import { t } from './i18n.ts';
import { formatNumber } from './numbers.ts';
import { saveFile } from './save-file.ts';
import { StaffFolderForm } from './staff-folder-form.ts';
import { shipResults } from './staff-ships-view.ts';
import { teamRow } from './staff-team-view.ts';
import { duration } from './stats-panel.ts';
import { surveyWords } from './survey-window.ts';
import { dateText } from './dates.ts';

type Report = ReportListing['reports'][number];
type Api = Pick<StaffApi, 'reports' | 'markReport' | 'surveyResults' | 'testers' | 'endTest' | 'setUploads'>;
type Guard = (errorId: string, action: () => Promise<void>) => void;

const write = (id: string, text: string): void => {
  setText(byId(id, HTMLElement), text);
};

/** The counts and the written lines, one row each. */
function resultsTable(survey: Survey, results: SurveyResults): string {
  const rows = results.questions.flatMap(({ id, counts, texts }) => {
    const question = surveyWords(survey.id, id);
    return [
      ...Object.entries(counts).map(([choice, count]) => [question, surveyWords(survey.id, id, choice), String(count)]),
      ...texts.map((text) => [question, text, '']),
    ];
  });
  return csvOf(rows);
}

export class StaffFeedbackView {
  readonly #api: Api;
  readonly #pages: Pick<HoloPages, 'enter' | 'leave'>;
  readonly #guard: Guard;
  readonly #picker = byId('staff-feedback-list', HTMLSelectElement);
  readonly #rows = byId('staff-feedback-rows', HTMLUListElement);
  readonly #results = byId('staff-feedback-results', HTMLElement);
  readonly #mark = byId('staff-report-mark', HTMLButtonElement);
  readonly #folder: StaffFolderForm;
  #current: Report | null = null;

  constructor(api: Api, pages: Pick<HoloPages, 'enter' | 'leave'>, guard: Guard) {
    this.#api = api;
    this.#pages = pages;
    this.#guard = guard;
    this.#folder = new StaffFolderForm(api, guard);
    this.#picker.addEventListener('change', () => {
      this.load();
    });
    this.#mark.addEventListener('click', () => {
      guard('staff-report-error', async () => {
        const report = this.#current;
        if (report === null) throw new AccountsError('notFound');
        if (report.status === 'open') {
          const version = byId('staff-report-version', HTMLInputElement).value.trim();
          const deployedRaw = byId('staff-report-deployed-at', HTMLInputElement).value;
          const deployedParsed = deployedRaw === '' ? NaN : Date.parse(deployedRaw);
          await api.markReport(report.id, 'done', {
            ...(version.length > 0 ? { version } : {}),
            ...(Number.isNaN(deployedParsed) ? {} : { deployedAt: deployedParsed }),
          });
        } else {
          await api.markReport(report.id, 'open');
        }
        await this.#load();
        this.#pages.leave('staff-report-page', 'staff-feedback-page');
      });
    });
    byId('staff-end-form', HTMLFormElement).addEventListener('submit', (event) => {
      event.preventDefault();
      guard('staff-end-error', async () => {
        await api.endTest();
        byId('staff-end-confirm', HTMLInputElement).checked = false;
        await this.#load();
        this.#pages.leave('staff-end-page', 'staff-feedback-page');
        this.#say(t('team.ended'));
      });
    });
  }

  load(): void {
    this.#guard('staff-feedback-error', async () => {
      try {
        await this.#load();
      } catch (error) {
        // The guard says what went wrong; the rows of another list would look like the answer.
        this.#rows.replaceChildren();
        this.#results.replaceChildren();
        throw error;
      }
    });
  }

  async #load(): Promise<void> {
    const picked = this.#picker.value;
    const survey = surveyOf(picked);
    if (survey !== null) {
      const results = await this.#api.surveyResults(survey.id);
      if (this.#picker.value === picked) this.#showResults(survey, results);
      return;
    }
    if (picked === 'team') {
      const { testers } = await this.#api.testers();
      if (this.#picker.value !== picked) return;
      this.#results.replaceChildren(...(testers.length === 0 ? [] : [this.#ender()]));
      this.#rows.replaceChildren(...testers.map((tester) => teamRow(tester, this.#pages, (picked) => { this.#folder.show(picked); })));
      this.#empty(testers.length === 0);
      return;
    }
    if (picked === 'ships') {
      const { testers } = await this.#api.testers();
      if (this.#picker.value !== picked) return;
      const parts = shipResults(testers);
      this.#rows.replaceChildren();
      this.#results.replaceChildren(...parts);
      this.#empty(parts.length === 0);
      return;
    }
    const status: ReportStatus = picked === 'done' ? 'done' : 'open';
    const { reports } = await this.#api.reports(status);
    // Another list was picked while this one was on its way.
    if (this.#picker.value !== picked) return;
    this.#results.replaceChildren();
    this.#rows.replaceChildren(...reports.map((report) => this.#row(report)));
    this.#empty(reports.length === 0);
  }

  #empty(empty: boolean): void {
    if (empty) this.#say(t('feedback.none'));
  }

  #say(words: string): void {
    byId('staff-feedback-error', HTMLElement).dataset['ok'] = 'true';
    write('staff-feedback-error', words);
  }

  /** Below the team: the way to the question that ends the test. */
  #ender(): HTMLButtonElement {
    const button = make('button', t('team.end'), 'holo-button is-danger');
    button.type = 'button';
    button.addEventListener('click', () => {
      write('staff-end-error', '');
      this.#pages.enter('staff-end-page', button);
    });
    return button;
  }

  #row(report: Report): HTMLLIElement {
    const pick = make('button', undefined, 'holo-go');
    pick.type = 'button';
    const about = t('feedback.row', { kind: t(`report.kind.${report.kind}`), level: report.place.level, date: dateText(report.createdAt) });
    pick.append(make('span', report.nickname ?? t('feedback.gone')), make('small', about));
    pick.addEventListener('click', () => {
      this.#show(report);
      this.#pages.enter('staff-report-page', pick);
    });
    const item = make('li');
    item.append(pick);
    return item;
  }

  #show(report: Report): void {
    this.#current = report;
    const { place } = report;
    write('staff-report-name', report.nickname ?? t('feedback.gone'));
    write('staff-report-kind', `${t(`report.kind.${report.kind}`)}, ${dateText(report.createdAt)}`);
    write('staff-report-text', report.text);
    const where = t('feedback.place', { mode: t(`feedback.mode.${place.mode}`), level: place.level, score: formatNumber(place.score), time: duration(place.playTimeS), style: t(`settings.style.${place.style}`) });
    const kind = place.testShip === undefined ? (place.practice ? t('feedback.practice') : '') : t('feedback.testShip', { level: place.testShip });
    write('staff-report-place', `${where} ${kind}`.trimEnd());
    write('staff-report-device', t('feedback.device', { version: place.version, screen: place.screen, browser: place.browser }));
    const open = report.status === 'open';
    byId('staff-report-resolution', HTMLElement).hidden = !open;
    if (open) {
      byId('staff-report-version', HTMLInputElement).value = GAME_VERSION;
      byId('staff-report-deployed-at', HTMLInputElement).value = '';
    }
    write('staff-report-error', '');
    setText(this.#mark, t(open ? 'feedback.finish' : 'feedback.reopen'));
  }

  #showResults(survey: Survey, results: SurveyResults): void {
    this.#rows.replaceChildren();
    const parts: HTMLElement[] = [make('p', t('feedback.answered', { count: results.answered }), 'holo-note')];
    for (const { id, counts, texts } of results.questions) {
      const facts = make('dl', undefined, 'holo-facts');
      for (const [choice, count] of Object.entries(counts)) {
        facts.append(make('dt', surveyWords(survey.id, id, choice)), make('dd', String(count)));
      }
      parts.push(make('h3', surveyWords(survey.id, id)), facts);
      if (texts.length === 0) continue;
      const list = make('ul');
      list.append(...texts.map((text) => make('li', text)));
      parts.push(list);
    }
    const save = make('button', t('feedback.download'), 'holo-button');
    save.type = 'button';
    save.addEventListener('click', () => {
      saveFile(`survey-${survey.id}.csv`, resultsTable(survey, results), 'text/csv');
    });
    this.#results.replaceChildren(...parts, save);
    this.#empty(results.answered === 0);
  }
}
