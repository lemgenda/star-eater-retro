/**
 * The title screen's best score: the shared board's top campaign run when
 * the leaderboard is online and answers, else this device's best. The full text
 * names the player; a second node holds the number alone for the Futuristic
 * plate (css/components/hud-futuristic.css).
 */
import { errorContext, logger } from '../core/logger.ts';
import { LeaderboardError } from '../leaderboard/leaderboard-port.ts';
import type { LeaderboardService } from '../leaderboard/leaderboard-service.ts';
import type { LocalScore } from '../persistence/high-scores.ts';
import { setText } from './dom.ts';
import { t } from './i18n.ts';

export type BestScoreBoard = Pick<LeaderboardService, 'online' | 'board'>;

export class BestScoreBadge {
  readonly #node: HTMLElement;
  readonly #number: HTMLElement;
  readonly #board: BestScoreBoard;
  readonly #deviceBest: () => LocalScore | null;

  constructor(node: HTMLElement, number: HTMLElement, board: BestScoreBoard, deviceBest: () => LocalScore | null) {
    this.#node = node;
    this.#number = number;
    this.#board = board;
    this.#deviceBest = deviceBest;
    // The text is dynamic from now on: a language change must not reset it.
    node.removeAttribute('data-i18n');
  }

  async update(): Promise<void> {
    if (!this.#board.online) {
      this.#showDevice();
      return;
    }
    try {
      const [top] = await this.#board.board('campaign', 1);
      if (top === undefined) this.#showDevice();
      else this.#show(top);
    } catch (error) {
      if (!(error instanceof LeaderboardError)) throw error;
      logger.info('best.boardUnavailable', errorContext(error));
      this.#showDevice();
    }
  }

  #showDevice(): void {
    this.#show(this.#deviceBest());
  }

  #show(best: Pick<LocalScore, 'score' | 'name'> | null): void {
    setText(this.#node, best === null ? t('hud.bestNone') : t('hud.bestBy', { score: best.score, name: best.name }));
    setText(this.#number, (best?.score ?? 0).toString());
  }
}
