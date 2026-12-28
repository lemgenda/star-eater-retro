/**
 * A tab opened with "Test here" in the difficulty panel: it starts a practice
 * run of Survival by itself, at the level asked for, and says on screen that
 * it is a test. After the run the player starts the next one as always.
 */
import { DIFFICULTY_TEST_HASH } from '../config/published-difficulty.ts';
import type { KeyPair } from '../persistence/settings.ts';
import { t } from '../ui/i18n.ts';
import type { Notice } from '../ui/notice.ts';
import { keyOf } from '../ui/run-notices.ts';
import type { GameSession } from './game-session.ts';

/** The level after `#difficulty-test=`; null when the page was not opened for a test. */
export function trialLevel(hash: string, first: number): number | null {
  if (hash === DIFFICULTY_TEST_HASH) return first;
  const level = new RegExp(`^${DIFFICULTY_TEST_HASH}=(\\d{1,4})$`).exec(hash)?.[1];
  return level === undefined ? null : Number(level);
}

export interface DifficultyTrialOptions {
  /** Null outside a test. */
  readonly level: number | null;
  /** The numbers under test are here and this player may use them. */
  readonly allowed: () => boolean;
  /** Settles when it is known who plays. */
  readonly account: Promise<unknown>;
  /** Close the start screen and start Survival. */
  readonly start: () => void;
  /** Say on the start screen why the test does not start. */
  readonly refuse: (message: string) => void;
  readonly session: Pick<GameSession, 'jumpToLevel'>;
  readonly notice: Pick<Notice, 'clear' | 'show'>;
  readonly say: (message: string) => void;
  readonly warpKey: () => KeyPair;
}

export class DifficultyTrial {
  readonly #o: DifficultyTrialOptions;
  #begun = false;

  constructor(options: DifficultyTrialOptions) {
    this.#o = options;
  }

  /** The start screen is up: the first time, start the test. */
  async begin(): Promise<void> {
    if (this.#o.level === null || this.#begun) return;
    this.#begun = true;
    await this.#o.account;
    if (this.#o.allowed()) this.#o.start();
    else this.#o.refuse(t('trial.refused'));
  }

  /** A test run flies: go to its level. */
  flying(): void {
    const { level, session, notice, say, warpKey } = this.#o;
    if (level === null) return;
    const card = { title: t('trial.title'), text: t('trial.text', { key: keyOf(warpKey()) }) };
    // First in the queue, before the mission of the level.
    notice.clear();
    notice.show(card);
    say(`${card.title}. ${card.text}`);
    if (!session.jumpToLevel(level)) say(t('warp.refused', { level }));
  }
}
