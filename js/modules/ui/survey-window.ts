/** A short survey for beta testers, on the start screen and never during play. */
import { SURVEY_TEXT_MAX, type Survey, type SurveyAnswers, type SurveyQuestion } from '../../../shared/tester-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import type { TesterApi } from '../accounts/tester-api.ts';
import { detach } from '../core/detach.ts';
import { errorContext, logger } from '../core/logger.ts';
import { byId, make, setText } from './dom.ts';
import { isStringKey, t } from './i18n.ts';
import { pictureWishes } from './picture-wishes.ts';
import type { ModalController } from './modal-controller.ts';
import { startFree } from './start-free.ts';

export interface SurveyWindowOptions {
  readonly modals: Pick<ModalController, 'open' | 'close'>;
  /** The start screen; a survey never opens elsewhere. */
  readonly intro: HTMLDialogElement;
  /** The tester's folder for screenshots and recordings. */
  readonly folder: () => string | null;
  /** Null for everyone but beta testers. */
  readonly api: () => Pick<TesterApi, 'dueSurvey' | 'answer'> | null;
}

/** The words of a question, or of one of its choices; numbers stand for themselves, and a thing of the game has its own name. */
export function surveyWords(survey: string, question: string, choice?: string): string {
  if (choice !== undefined && /^\d+(-\d+)?$/.test(choice)) return choice;
  if (choice !== undefined && isStringKey(choice)) return t(choice);
  const key = ['survey', survey, question, ...(choice === undefined ? [] : [choice])].join('.');
  if (!isStringKey(key)) throw new Error(`No words for "${key}"`);
  return t(key);
}

export class SurveyWindow {
  readonly #o: SurveyWindowOptions;
  readonly #dialog = byId('dlg-survey', HTMLDialogElement);
  readonly #form = byId('survey-form', HTMLFormElement);
  readonly #questions = byId('survey-questions', HTMLElement);
  readonly #status = byId('survey-status', HTMLElement);
  readonly #send = byId('survey-send', HTMLButtonElement);
  #survey: Survey | null = null;
  /** Asked once per visit; "Later" brings it back at the next start of the game. */
  #asked = false;

  constructor(options: SurveyWindowOptions) {
    this.#o = options;
    byId('survey-later', HTMLButtonElement).addEventListener('click', () => {
      options.modals.close(this.#dialog, 'later');
    });
    this.#form.addEventListener('submit', (event) => {
      event.preventDefault();
      detach(this.#submit(), 'surveys.sendRejected');
    });
  }

  /** The start screen is on show: ask what is due, once no other window is open. Whether a survey opened. */
  async offer(): Promise<boolean> {
    const api = this.#o.api();
    if (this.#asked || api === null) return false;
    try {
      const survey = await api.dueSurvey();
      if (survey === null || !(await startFree(this.#o.intro)) || this.#wasAsked()) return false;
      this.#open(survey);
      return true;
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      logger.warning('surveys.dueFailed', errorContext(error));
      return false;
    }
  }

  /** Another visit to the start screen may have asked during the wait. */
  #wasAsked(): boolean {
    return this.#asked;
  }

  #open(survey: Survey): void {
    this.#asked = true;
    this.#survey = survey;
    this.#questions.replaceChildren(...survey.questions.map((question) => this.#field(survey, question)));
    byId('survey-pictures', HTMLElement).replaceChildren(...pictureWishes(survey, this.#o.folder()));
    setText(this.#status, '');
    detach(this.#o.modals.open(this.#dialog, { dismissable: true }), 'surveys.dialogRejected');
  }

  #field(survey: Survey, question: SurveyQuestion): HTMLFieldSetElement {
    const field = make('fieldset', undefined, 'survey-question');
    field.append(make('legend', surveyWords(survey.id, question.id)));
    const line = make('textarea');
    line.name = `${question.id}-text`;
    line.maxLength = SURVEY_TEXT_MAX;
    line.rows = 2;
    const inWords = question.choices.length === 0;
    line.hidden = !inWords;
    line.required = inWords;
    line.setAttribute('aria-label', inWords ? surveyWords(survey.id, question.id) : t('survey.more'));
    for (const choice of question.choices) {
      const label = make('label', undefined, 'survey-choice');
      const input = make('input');
      input.type = 'radio';
      input.name = question.id;
      input.value = choice;
      input.required = true;
      input.addEventListener('change', () => {
        line.hidden = !question.textAfter.includes(choice);
      });
      label.append(input, make('span', surveyWords(survey.id, question.id, choice)));
      field.append(label);
    }
    if (inWords || question.textAfter.length > 0) field.append(line);
    return field;
  }

  #answers(survey: Survey): SurveyAnswers {
    const data = new FormData(this.#form);
    const read = (name: string): string => {
      const value = data.get(name);
      return typeof value === 'string' ? value.trim() : '';
    };
    return Object.fromEntries(
      survey.questions.map((question) => {
        const choice = read(question.id);
        const text = question.choices.length === 0 || question.textAfter.includes(choice) ? read(`${question.id}-text`) : '';
        return [question.id, text === '' ? { choice } : { choice, text }];
      }),
    );
  }

  async #submit(): Promise<void> {
    const survey = this.#survey;
    const api = this.#o.api();
    if (survey === null || api === null) return;
    this.#send.disabled = true;
    try {
      await api.answer(survey, this.#answers(survey));
      this.#o.modals.close(this.#dialog, 'sent');
    } catch (error) {
      if (!(error instanceof AccountsError)) throw error;
      logger.warning('surveys.sendFailed', errorContext(error));
      setText(this.#status, t('survey.failed'));
    } finally {
      this.#send.disabled = false;
    }
  }
}
