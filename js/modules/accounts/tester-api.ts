/** What a beta tester sends: problem reports and survey answers. */
import { okSchema, surveyDueSchema, surveyOf, type Survey, type SurveyAnswers, type TesterReport } from '../../../shared/tester-contract.ts';
import type { ApiTransport } from './api-transport.ts';

export class TesterApi {
  readonly #transport: Pick<ApiTransport, 'request'>;
  /** The latest survey reached, known once the start screen asked for a due one. */
  stage: Survey | null = null;

  constructor(transport: Pick<ApiTransport, 'request'>) {
    this.#transport = transport;
  }

  async report(report: TesterReport): Promise<void> {
    await this.#transport.request('/me/reports', okSchema, report);
  }

  /** The survey to ask now; null for none, or for one this version of the game does not know. */
  async dueSurvey(): Promise<Survey | null> {
    const { due, stage } = await this.#transport.request('/me/surveys', surveyDueSchema);
    this.stage = stage === null ? null : surveyOf(stage);
    return due === null ? null : surveyOf(due);
  }

  async answer(survey: Survey, answers: SurveyAnswers): Promise<void> {
    await this.#transport.request(`/me/surveys/${survey.id}`, okSchema, { answers });
  }
}
