/**
 * The notice card over the arena: a title and one line, shown for a few
 * seconds of play. Time runs only while the game runs (the frame passes 0
 * while it is paused), so a card is never missed behind a dialog. Cards
 * queue in order. The card is decoration (aria-hidden); whoever shows one
 * also tells the announcer.
 */
import { setText } from './dom.ts';

export interface NoticeCard {
  readonly title: string;
  readonly text: string;
}

export interface NoticeNodes {
  readonly root: HTMLElement;
  readonly title: HTMLElement;
  readonly text: HTMLElement;
}

/** Seconds of play a card stays up. */
const NOTICE_SECONDS = 5;

export class Notice {
  readonly #nodes: NoticeNodes;
  readonly #queue: NoticeCard[] = [];
  #left = 0;

  constructor(nodes: NoticeNodes) {
    this.#nodes = nodes;
    nodes.root.hidden = true;
  }

  show(card: NoticeCard): void {
    this.#queue.push(card);
    if (this.#left <= 0) this.#next();
  }

  /** Advance by `dt` seconds of play. */
  sync(dt: number): void {
    if (this.#left <= 0) return;
    this.#left -= dt;
    if (this.#left <= 0) this.#next();
  }

  /** Drop every card, as when a run ends. */
  clear(): void {
    this.#queue.length = 0;
    this.#left = 0;
    this.#nodes.root.hidden = true;
  }

  #next(): void {
    const card = this.#queue.shift();
    if (card === undefined) {
      this.#left = 0;
      this.#nodes.root.hidden = true;
      return;
    }
    setText(this.#nodes.title, card.title);
    setText(this.#nodes.text, card.text);
    this.#left = NOTICE_SECONDS;
    this.#nodes.root.hidden = false;
  }
}
