/** High score tabs (spec 14.1): Campaign, Endless, New pilots, Weekly, Assist, Device, and Santa Adventure in its season. */
import type { BoardEntry, BoardId } from '../../../shared/leaderboard-contract.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { SantaStatus } from '../../../shared/santa-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import { LeaderboardError } from '../leaderboard/leaderboard-port.ts';
import type { LeaderboardService } from '../leaderboard/leaderboard-service.ts';
import type { LocalScore } from '../persistence/high-scores.ts';
import { byId, make, setText } from './dom.ts';
import { HoloPages } from './holo/holo-pages.ts';
import { getLocale, t } from './i18n.ts';
import { santaTable } from './santa-board.ts';
import type { StringKey } from './strings-en.ts';
import { detach } from '../core/detach.ts';

type Tab = 'campaign' | 'endless' | 'newcomer' | 'weekly' | 'assist' | 'device' | 'santa';

/** The board of the event, for those who are invited. */
export interface SantaBoardSource {
  readonly invited: boolean;
  board(): Promise<SantaStatus['board']>;
}

const TAB_BOARDS: Readonly<Record<Exclude<Tab, 'device' | 'santa'>, readonly { board: BoardId; caption: StringKey }[]>> = {
  campaign: [{ board: 'campaign', caption: 'scores.campaign' }],
  endless: [{ board: 'endless', caption: 'scores.endless' }],
  newcomer: [{ board: 'newcomer-endless', caption: 'scores.newcomer' }],
  weekly: [
    { board: 'weekly-campaign', caption: 'scores.campaign' },
    { board: 'weekly-endless', caption: 'scores.endless' },
    { board: 'weekly-newcomer', caption: 'scores.newcomer' },
  ],
  assist: [
    { board: 'assist-campaign', caption: 'scores.campaign' },
    { board: 'assist-endless', caption: 'scores.endless' },
  ],
};

interface Row {
  rank: number;
  name: string;
  score: number;
  level: number;
  assist: boolean;
  continues: number;
}

const isTab = (v: string | undefined): v is Tab =>
  v === 'campaign' || v === 'endless' || v === 'newcomer' || v === 'weekly' || v === 'assist' || v === 'device' || v === 'santa';

export class HighScoreModal {
  readonly dialog = byId('dlg-scores', HTMLDialogElement);
  readonly #panel = byId('scores-panel', HTMLElement);
  readonly #status = byId('scores-status', HTMLElement);
  readonly #tables = byId('scores-tables', HTMLElement);
  readonly #service: LeaderboardService;
  readonly #device: () => readonly LocalScore[];
  readonly #santa: SantaBoardSource;
  readonly #santaTab = byId('tab-santa', HTMLButtonElement);
  readonly #pages: HoloPages;
  #request = 0;

  constructor(service: LeaderboardService, device: () => readonly LocalScore[], santa: SantaBoardSource) {
    this.#service = service;
    this.#device = device;
    this.#santa = santa;
    this.#pages = new HoloPages(this.dialog, (tab) => {
      detach(this.select(tab), 'scores.selectRejected');
    });
  }

  async show(): Promise<void> {
    this.#pages.offer((tab) => tab !== this.#santaTab || this.#santa.invited);
    await this.select(byId('tab-campaign', HTMLButtonElement));
  }

  async select(tab: HTMLButtonElement): Promise<void> {
    this.#pages.turnTo(tab);
    this.#panel.setAttribute('aria-labelledby', tab.id);
    const name = tab.dataset['board'];
    if (!isTab(name)) return;
    const request = ++this.#request;
    this.#tables.replaceChildren();
    this.#tables.dataset['shows'] = name;
    if (name === 'device') {
      setText(this.#status, '');
      const rows = this.#device().map((s, i) => ({ rank: i + 1, name: s.name, score: s.score, level: s.level, assist: s.assist, continues: s.continues }));
      this.#tables.append(this.#table(t('scores.device'), rows, true));
      return;
    }
    setText(this.#status, t('scores.loading'));
    try {
      if (name === 'santa') {
        const board = await this.#santa.board();
        if (request !== this.#request) return;
        setText(this.#status, '');
        this.#tables.append(santaTable(board));
        return;
      }
      const results = await Promise.all(
        TAB_BOARDS[name].map(async (b) => ({ caption: t(b.caption), entries: await this.#service.board(b.board, name === 'weekly' ? 10 : 100) })),
      );
      if (request !== this.#request) return;
      setText(this.#status, name === 'newcomer' ? t('scores.newcomerNote') : '');
      for (const r of results) this.#tables.append(this.#table(r.caption, r.entries.map(toRow), results.length === 1));
    } catch (error) {
      if (!(error instanceof LeaderboardError || error instanceof AccountsError)) throw error;
      logger.info('scores.unavailable', errorContext(error));
      if (request === this.#request) setText(this.#status, t('scores.offline'));
    }
  }

  /** A board alone in the window has its name on the tab already: its caption is for screen readers. */
  #table(caption: string, rows: readonly Row[], alone: boolean): HTMLElement {
    if (rows.length === 0) return make('p', `${caption}: ${t('scores.empty')}`);
    const table = make('table', undefined, 'holo-table');
    table.append(make('caption', caption, alone ? 'visually-hidden' : undefined));
    const head = make('tr');
    for (const key of ['scores.rank', 'scores.name', 'scores.score', 'scores.level'] as const) {
      const th = make('th', t(key), key === 'scores.name' ? undefined : 'num');
      th.scope = 'col';
      head.append(th);
    }
    table.append(make('thead'), make('tbody'));
    table.tHead?.append(head);
    const body = table.tBodies[0];
    const count = new Intl.NumberFormat(getLocale());
    for (const row of rows) {
      const tr = make('tr');
      const name = make('td', row.name);
      if (row.assist) name.append(' ', make('span', t('scores.assistMark'), 'assist-mark'));
      if (row.continues > 0) name.append(' ', make('span', t('scores.continues', { count: row.continues }), 'assist-mark'));
      tr.append(
        make('td', row.rank.toString(), 'num'),
        name,
        make('td', count.format(row.score), 'num'),
        make('td', row.level.toString(), 'num'),
      );
      body?.append(tr);
    }
    return table;
  }
}

const toRow = (e: BoardEntry): Row => ({
  rank: e.rank,
  name: e.name,
  score: e.score,
  level: e.level,
  assist: e.assist,
  continues: e.continues,
});
