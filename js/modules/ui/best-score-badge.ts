/**
 * The title screen's best score: the shared board's top campaign run when
 * the leaderboard is online and answers, else this device's best. The full text
 * names the player for screen readers; the eye sees the player's name tag and
 * the number alone (css/components/rank-tag.css). The right screen of the
 * cockpit shows score, rank and name in words.
 */
import { errorContext, logger } from '../core/logger.ts';
import { LeaderboardError } from '../leaderboard/leaderboard-port.ts';
import type { LeaderboardService } from '../leaderboard/leaderboard-service.ts';
import type { LocalScore } from '../persistence/high-scores.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import { formatNumber } from './numbers.ts';
import { showHolderTag, type Standing } from './pilot-tag.ts';

export type BestScoreBoard = Pick<LeaderboardService, 'online' | 'board'>;

export class BestScoreBadge {
  readonly #node: HTMLElement;
  readonly #number: HTMLElement;
  readonly #board: BestScoreBoard;
  readonly #deviceBest: () => LocalScore | null;
  readonly #standingOf: (name: string) => Standing;
  readonly #answered: (reached: boolean) => void;
  #shown: { readonly best: Pick<LocalScore, 'score' | 'name'>; readonly standing: Standing } | null = null;

  /**
   * `standingOf` answers for scores that come without a rank: this device's, or an
   * older Worker's. `answered` hears whether the server could be reached.
   */
  constructor(node: HTMLElement, number: HTMLElement, board: BestScoreBoard, deviceBest: () => LocalScore | null, standingOf: (name: string) => Standing, answered: (reached: boolean) => void = () => undefined) {
    this.#node = node;
    this.#number = number;
    this.#board = board;
    this.#deviceBest = deviceBest;
    this.#standingOf = standingOf;
    this.#answered = answered;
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
      this.#answered(true);
      if (top === undefined) this.#showDevice();
      else this.#show(top, top.pilotRank === undefined ? undefined : { rank: top.pilotRank, role: top.pilotRole ?? null });
    } catch (error) {
      if (!(error instanceof LeaderboardError)) throw error;
      logger.info('best.boardUnavailable', errorContext(error));
      this.#answered(error.kind !== 'offline');
      this.#showDevice();
    }
  }

  #showDevice(): void {
    this.#show(this.#deviceBest());
  }

  /** Write what was found; also after a language change. */
  render(): void {
    const shown = this.#shown;
    setText(this.#node, shown === null ? t('hud.bestNone') : t('hud.bestBy', { score: shown.best.score, name: shown.best.name }));
    setText(this.#number, (shown?.best.score ?? 0).toString());
    setText(byId('cockpit-best', HTMLElement), shown === null ? '' : t('console.best', { score: formatNumber(shown.best.score) }));
    setText(byId('cockpit-holder', HTMLElement), shown === null ? '' : t('console.pilotName', { rank: t(`rank.${shown.standing.rank}`), name: shown.best.name }));
    showHolderTag(shown === null ? null : { name: shown.best.name, standing: shown.standing });
  }

  #show(best: Pick<LocalScore, 'score' | 'name'> | null, standing?: Standing): void {
    this.#shown = best === null ? null : { best, standing: standing ?? this.#standingOf(best.name) };
    this.render();
  }
}
