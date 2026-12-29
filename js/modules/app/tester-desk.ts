/** What beta testers send, as the orchestrator sees it: problem reports from the pause window and surveys on the start screen. */
import type { Me } from '../../../shared/accounts-contract.ts';
import type { ReportPlace } from '../../../shared/tester-contract.ts';
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import type { ApiTransport } from '../accounts/api-transport.ts';
import { TesterApi } from '../accounts/tester-api.ts';
import type { ModalController } from '../ui/modal-controller.ts';
import { pictureWishes } from '../ui/picture-wishes.ts';
import { ReportWindow } from '../ui/report-window.ts';
import { SurveyWindow } from '../ui/survey-window.ts';
import type { GameSession } from './game-session.ts';
import { GAME_VERSION } from './game-version.ts';

export interface TesterDeskOptions {
  /** Null where the game has no accounts server. */
  readonly transport: ApiTransport | null;
  readonly account: () => Me | null;
  readonly modals: Pick<ModalController, 'open' | 'close'>;
  readonly intro: HTMLDialogElement;
  readonly session: Pick<GameSession, 'world' | 'practice'>;
  readonly style: () => VisualStyleId;
  readonly santa: () => boolean;
}

const BROWSER_MAX = 200;

export class TesterDesk {
  readonly #reports: ReportWindow;
  readonly #surveys: SurveyWindow;

  constructor(options: TesterDeskOptions) {
    const api = options.transport === null ? null : new TesterApi(options.transport);
    const shared = { modals: options.modals, api: () => (options.account()?.role === 'tester' ? api : null) };
    const folder = (): string | null => options.account()?.uploads ?? null;
    this.#reports = new ReportWindow({ ...shared, place: () => placeOf(options), wishes: () => pictureWishes(api?.stage ?? null, folder()) });
    this.#surveys = new SurveyWindow({ ...shared, intro: options.intro, folder });
  }

  /** The pause window opens. */
  paused(): void {
    this.#reports.sync();
  }

  /** The start screen is on show. Whether a survey opened. */
  offerSurvey(): Promise<boolean> {
    return this.#surveys.offer();
  }
}

/** Where the run on screen is; null without one. */
function placeOf({ session, style, santa }: TesterDeskOptions): ReportPlace | null {
  const run = session.world?.run;
  if (run === undefined) return null;
  return {
    mode: santa() ? 'santa' : run.mode,
    level: run.level,
    score: Math.round(run.score),
    playTimeS: Math.floor(run.playTime),
    practice: session.practice,
    ...(run.testShip === null ? {} : { testShip: run.testShip }),
    style: style(),
    version: GAME_VERSION,
    screen: `${String(window.innerWidth)}x${String(window.innerHeight)}`,
    browser: navigator.userAgent.slice(0, BROWSER_MAX),
  };
}
