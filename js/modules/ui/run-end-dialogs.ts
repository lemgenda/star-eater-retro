/**
 * The dialogs that end a run: game over (with a checkpoint continue), the
 * campaign victory, and the result screen that submits the score.
 */
import { errorContext, logger } from '../core/logger.ts';
import type { GameSession } from '../app/game-session.ts';
import type { SubmitOutcome } from '../leaderboard/leaderboard-service.ts';
import type { GameMode, World } from '../world/types.ts';
import { byId, make, setText } from './dom.ts';
import { t } from './i18n.ts';
import { formatNumber } from './numbers.ts';
import type { ModalController } from './modal-controller.ts';
import { reached } from './pause-window.ts';
import { LEMNET_CHOICE } from './start-options.ts';
import type { SurvivalGate } from './survival-gate.ts';
import type { SummaryLine } from './run-summary.ts';
import type { StringKey } from './strings-en.ts';

export type RunEndSession = Pick<GameSession, 'finish' | 'continueRun' | 'continueIntoEndless' | 'quitToTitle'>;

export interface RunEndOptions {
  readonly modals: ModalController;
  readonly session: RunEndSession;
  /** A score was submitted: the best-score line may have changed. */
  readonly scoreSubmitted: () => void;
  /** The run is over and closed: show the title screen. */
  readonly backToTitle: () => Promise<void>;
  /** The run is over and closed: start the same mode again at once. */
  readonly again: (mode: GameMode | typeof LEMNET_CHOICE) => Promise<void>;
  /** What the run achieved, for the result screen. */
  readonly summary: () => readonly SummaryLine[];
  /** Time, enemies and bosses of the run. */
  readonly tiles: () => readonly SummaryLine[];
  /** Sends a guest to registration before Survival. */
  readonly gate: Pick<SurvivalGate, 'closed' | 'prompt'>;
  /** Santa Adventure: resolves true once the server has the end of the run. */
  readonly santaSettled: () => Promise<boolean>;
}

/** The place on the shared board, or a dash without one. */
const boardPlace = (outcome: SubmitOutcome): string =>
  outcome.status === 'ranked' && outcome.result.rank !== null ? outcome.result.rank.toString() : '-';

/** The result line for a submitted run. */
export function overStatus(outcome: SubmitOutcome): string {
  const local = outcome.localRank === null ? '' : ` ${t('over.localRank', { rank: outcome.localRank })}`;
  switch (outcome.status) {
    case 'ranked':
      return local.trim();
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

function pair(line: SummaryLine): HTMLElement {
  const group = make('div');
  group.append(make('dt', line.label), make('dd', line.value));
  return group;
}

export class RunEndDialogs {
  readonly #o: RunEndOptions;
  readonly #over = byId('dlg-over', HTMLDialogElement);
  readonly #tiles = byId('over-tiles', HTMLElement);
  readonly #continue = byId('over-continue', HTMLButtonElement);
  readonly #finish = byId('over-finish', HTMLButtonElement);
  readonly #again = byId('over-again', HTMLButtonElement);
  readonly #status = byId('over-status', HTMLElement);
  readonly #note = byId('over-note', HTMLElement);
  readonly #summary = byId('over-summary', HTMLElement);
  readonly #end = byId('dlg-end', HTMLDialogElement);
  readonly #endTiles = byId('end-tiles', HTMLElement);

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
    this.#showTiles(this.#tiles, t('hud.score'), world.run.bestScore, reached(world));
    setText(this.#status, '');
    const checkpoint = world.run.checkpoint;
    this.#setNote(checkpoint === null ? '' : t('over.continueNote', { level: checkpoint.level, score: checkpoint.score }));
    this.#showSummary([]);
    this.#continue.hidden = false;
    this.#again.hidden = true;
    setText(this.#continue, t('over.continue', { level: world.run.checkpoint?.level ?? world.run.level }));
    this.#nameFinish('over.finish');
    const choice = await this.#o.modals.open(this.#over, { dismissable: false });
    if (choice === 'continue') this.#o.session.continueRun();
    else await this.#result(world, false);
  }

  /**
   * The campaign is won: go on into Survival Mode or end the run. A guest who
   * wants to go on keeps the victory and is asked to register on the title.
   */
  async victory(world: World): Promise<void> {
    this.#showTiles(this.#endTiles, t('hud.score'), world.run.score, reached(world));
    const choice = await this.#o.modals.open(this.#end, { dismissable: false });
    if (choice === 'endless' && !this.#o.gate.closed) this.#o.session.continueIntoEndless();
    else await this.#result(world, true, choice === 'endless');
  }

  /** The lives of the day are gone; the run itself goes on tomorrow. */
  async #santa(world: World): Promise<void> {
    this.#showTiles(this.#tiles, t('santa.presents'), world.run.bestScore, reached(world));
    this.#continue.hidden = true;
    // The next lives come at midnight.
    this.#again.hidden = true;
    this.#setNote(t('santa.overNote', { level: world.run.level }));
    this.#showSummary(this.#o.summary());
    this.#nameFinish('over.back');
    setText(this.#status, t('over.submitting'));
    const pending = this.#o.modals.open(this.#over, { dismissable: false });
    setText(this.#status, t((await this.#o.santaSettled()) ? 'santa.overKept' : 'santa.overWaiting'));
    await pending;
    this.#o.session.quitToTitle();
    await this.#o.backToTitle();
  }

  #showSummary(lines: readonly SummaryLine[]): void {
    this.#summary.replaceChildren(...lines.map(pair));
    this.#summary.hidden = lines.length === 0;
  }

  #showTiles(tiles: HTMLElement, points: string, score: number, level: readonly [string, string], place: string | null = null): void {
    const lines = [{ label: points, value: formatNumber(score) }, { label: level[0], value: level[1] }, ...this.#o.tiles()];
    if (place !== null) lines.push({ label: t('over.place'), value: place });
    tiles.replaceChildren(...lines.map(pair));
  }

  /** The key stays on the button, so a language change reaches it. */
  #nameFinish(key: StringKey): void {
    this.#finish.dataset['i18n'] = key;
    setText(this.#finish, t(key));
  }

  #setNote(text: string): void {
    setText(this.#note, text);
    this.#note.hidden = text === '';
  }

  async #result(world: World, victory: boolean, wantsSurvival = false): Promise<void> {
    const { lemnet, maxLevel, bestScore, startMode } = world.run;
    const show = (place: string): void => {
      // LemNet has no board yet.
      if (lemnet !== null) this.#showTiles(this.#tiles, t('hud.score'), bestScore, reached(world));
      else this.#showTiles(this.#tiles, t('hud.score'), bestScore, [t('hud.level'), formatNumber(maxLevel)], place);
    };
    show('-');
    this.#continue.hidden = true;
    this.#again.hidden = false;
    this.#setNote(victory ? '' : assistHint(world));
    this.#showSummary(this.#o.summary());
    this.#nameFinish('over.back');
    setText(this.#status, t('over.submitting'));
    const pending = this.#o.modals.open(this.#over, { dismissable: false });
    try {
      const outcome = await this.#o.session.finish(victory);
      show(boardPlace(outcome));
      setText(this.#status, lemnet === null ? overStatus(outcome) : t('lemnet.practice'));
    } catch (error) {
      logger.error('run.finishFailed', errorContext(error));
      setText(this.#status, t('over.pending'));
    }
    this.#o.scoreSubmitted();
    const choice = await pending;
    this.#o.session.quitToTitle();
    if (choice === 'again') {
      await this.#o.again(lemnet === null ? startMode : LEMNET_CHOICE);
      return;
    }
    const title = this.#o.backToTitle();
    if (wantsSurvival) this.#o.gate.prompt();
    await title;
  }
}
