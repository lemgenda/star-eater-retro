/**
 * The dialogs that end a run: game over (with a checkpoint continue), the
 * campaign victory, and the result screen that submits the score.
 */
import { errorContext, logger } from '../core/logger.ts';
import type { GameSession } from '../app/game-session.ts';
import type { SubmitOutcome } from '../leaderboard/leaderboard-service.ts';
import type { World } from '../world/types.ts';
import { byId, labelOf, make, setText } from './dom.ts';
import { t } from './i18n.ts';
import type { ModalController } from './modal-controller.ts';
import type { SurvivalGate } from './survival-gate.ts';
import type { SummaryLine } from './run-summary.ts';

export type RunEndSession = Pick<GameSession, 'finish' | 'continueRun' | 'continueIntoEndless' | 'quitToTitle'>;

export interface RunEndOptions {
  readonly modals: ModalController;
  readonly session: RunEndSession;
  /** A score was submitted: the best-score line may have changed. */
  readonly scoreSubmitted: () => void;
  /** The run is over and closed: show the title screen. */
  readonly backToTitle: () => Promise<void>;
  /** What the run achieved, for the result screen. */
  readonly summary: () => readonly SummaryLine[];
  /** Sends a guest to registration before Survival. */
  readonly gate: Pick<SurvivalGate, 'closed' | 'prompt'>;
  /** Santa Adventure: resolves true once the server has the end of the run. */
  readonly santaSettled: () => Promise<boolean>;
}

/** The result line for a submitted run. */
export function overStatus(outcome: SubmitOutcome): string {
  const local = outcome.localRank === null ? '' : ` ${t('over.localRank', { rank: outcome.localRank })}`;
  switch (outcome.status) {
    case 'ranked':
      return `${outcome.result.rank === null ? '' : t('over.rank', { rank: outcome.result.rank })}${local}`;
    case 'pending':
      return `${t('over.pending')}${local}`;
    case 'offline':
      return `${t('over.offline')}${local}`;
    case 'rejected':
      return `${t('over.rejected')}${local}`;
    case 'practice':
      return t('over.practice');
  }
}

/**
 * A campaign run lost before the first boss, without Assist mode: one line
 * suggesting it. Empty otherwise.
 */
export function assistHint(world: World): string {
  const firstBoss = world.config.progression.bossLevels[0]?.level ?? 0;
  const early = world.run.mode === 'campaign' && world.run.maxLevel < firstBoss;
  return early && !world.run.assist ? t('over.assistHint', { lives: world.config.rules.player.assistLives }) : '';
}

export class RunEndDialogs {
  readonly #o: RunEndOptions;
  readonly #over = byId('dlg-over', HTMLDialogElement);
  readonly #score = byId('over-score', HTMLElement);
  readonly #level = byId('over-level', HTMLElement);
  readonly #continue = byId('over-continue', HTMLButtonElement);
  readonly #finish = byId('over-finish', HTMLButtonElement);
  readonly #status = byId('over-status', HTMLElement);
  readonly #note = byId('over-note', HTMLElement);
  readonly #summary = byId('over-summary', HTMLElement);
  readonly #end = byId('dlg-end', HTMLDialogElement);
  readonly #endScore = byId('end-score', HTMLElement);
  readonly #endStatus = byId('end-status', HTMLElement);

  constructor(options: RunEndOptions) {
    this.#o = options;
  }

  /** Lives are gone: continue from the checkpoint when allowed, else end the run. */
  async gameOver(world: World, canContinue: boolean): Promise<void> {
    if (world.run.santa !== null) {
      await this.#santa(world);
      return;
    }
    if (!canContinue) {
      await this.#result(world, false);
      return;
    }
    setText(this.#score, t('over.score', { score: world.run.bestScore }));
    setText(this.#level, t('over.level', { level: world.run.level }));
    setText(this.#status, '');
    const checkpoint = world.run.checkpoint;
    this.#setNote(checkpoint === null ? '' : t('over.continueNote', { level: checkpoint.level, score: checkpoint.score }));
    this.#showSummary([]);
    this.#continue.hidden = false;
    setText(labelOf(this.#continue), t('over.continue', { level: world.run.checkpoint?.level ?? world.run.level }));
    setText(labelOf(this.#finish), t('over.finish'));
    const choice = await this.#o.modals.open(this.#over, { dismissable: false });
    if (choice === 'continue') this.#o.session.continueRun();
    else await this.#result(world, false);
  }

  /**
   * The campaign is won: go on into Survival Mode or end the run. A guest who
   * wants to go on keeps the victory and is asked to register on the title.
   */
  async victory(world: World): Promise<void> {
    setText(this.#endScore, t('over.score', { score: world.run.score }));
    setText(this.#endStatus, '');
    const choice = await this.#o.modals.open(this.#end, { dismissable: false });
    if (choice === 'endless' && !this.#o.gate.closed) this.#o.session.continueIntoEndless();
    else await this.#result(world, true, choice === 'endless');
  }

  /** The lives of the day are gone; the run itself goes on tomorrow. */
  async #santa(world: World): Promise<void> {
    setText(this.#score, t('santa.overPresents', { count: world.run.bestScore }));
    setText(this.#level, t('over.level', { level: world.run.level }));
    this.#continue.hidden = true;
    this.#setNote(t('santa.overNote', { level: world.run.level }));
    this.#showSummary(this.#o.summary());
    setText(labelOf(this.#finish), t('over.again'));
    setText(this.#status, t('over.submitting'));
    const pending = this.#o.modals.open(this.#over, { dismissable: false });
    setText(this.#status, t((await this.#o.santaSettled()) ? 'santa.overKept' : 'santa.overWaiting'));
    await pending;
    this.#o.session.quitToTitle();
    await this.#o.backToTitle();
  }

  #showSummary(lines: readonly SummaryLine[]): void {
    this.#summary.replaceChildren(...lines.flatMap((line) => [make('dt', line.label), make('dd', line.value)]));
    this.#summary.hidden = lines.length === 0;
  }

  #setNote(text: string): void {
    setText(this.#note, text);
    this.#note.hidden = text === '';
  }

  async #result(world: World, victory: boolean, wantsSurvival = false): Promise<void> {
    setText(this.#score, t('over.score', { score: world.run.bestScore }));
    setText(this.#level, t('over.level', { level: world.run.maxLevel }));
    this.#continue.hidden = true;
    this.#setNote(victory ? '' : assistHint(world));
    this.#showSummary(this.#o.summary());
    setText(labelOf(this.#finish), t('over.again'));
    setText(this.#status, t('over.submitting'));
    const pending = this.#o.modals.open(this.#over, { dismissable: false });
    try {
      setText(this.#status, overStatus(await this.#o.session.finish(victory)));
    } catch (error) {
      logger.error('run.finishFailed', errorContext(error));
      setText(this.#status, t('over.pending'));
    }
    this.#o.scoreSubmitted();
    await pending;
    this.#o.session.quitToTitle();
    const title = this.#o.backToTitle();
    if (wantsSurvival) this.#o.gate.prompt();
    await title;
  }
}
