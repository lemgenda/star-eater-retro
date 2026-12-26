/** High score tabs (spec 14.1): Campaign, Endless, Weekly, Assist, Device, and Santa Adventure in its season. */
import type { BoardEntry, BoardId } from '../../../shared/leaderboard-contract.ts';
import { errorContext, logger } from '../core/logger.ts';
import type { SantaStatus } from '../../../shared/santa-contract.ts';
import { AccountsError } from '../accounts/api-transport.ts';
import { LeaderboardError } from '../leaderboard/leaderboard-port.ts';
import type { LeaderboardService } from '../leaderboard/leaderboard-service.ts';
import type { LocalScore } from '../persistence/high-scores.ts';
import { byId, make, setText } from './dom.ts';
import { getLocale, t } from './i18n.ts';
import { santaTable } from './santa-board.ts';
import type { StringKey } from './strings-en.ts';
import { detach } from '../core/detach.ts';

type Tab = 'campaign' | 'endless' | 'weekly' | 'assist' | 'device' | 'santa';

/** The board of the event, for those who are invited. */
export interface SantaBoardSource {
  readonly invited: boolean;
  board(): Promise<SantaStatus['board']>;
}

const TAB_BOARDS: Readonly<Record<Exclude<Tab, 'device' | 'santa'>, readonly { board: BoardId; caption: StringKey }[]>> = {
  campaign: [{ board: 'campaign', caption: 'scores.campaign' }],
  endless: [{ board: 'endless', caption: 'scores.endless' }],
  weekly: [
    { board: 'weekly-campaign', caption: 'scores.campaign' },
    { board: 'weekly-endless', caption: 'scores.endless' },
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
  continues: number;
  assist: boolean;
  date: number;
}

const isTab = (v: string | undefined): v is Tab =>
  v === 'campaign' || v === 'endless' || v === 'weekly' || v === 'assist' || v === 'device' || v === 'santa';

export class HighScoreModal {
  readonly dialog = byId('dlg-scores', HTMLDialogElement);
  readonly #tabs = [...this.dialog.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  readonly #panel = byId('scores-panel', HTMLElement);
  readonly #status = byId('scores-status', HTMLElement);
  readonly #tables = byId('scores-tables', HTMLElement);
  readonly #service: LeaderboardService;
  readonly #device: () => readonly LocalScore[];
  readonly #santa: SantaBoardSource;
  readonly #santaTab = byId('tab-santa', HTMLButtonElement);
  #request = 0;

  constructor(service: LeaderboardService, device: () => readonly LocalScore[], santa: SantaBoardSource) {
    this.#service = service;
    this.#device = device;
    this.#santa = santa;
    for (const tab of this.#tabs) {
      tab.addEventListener('click', () => {
        detach(this.select(tab), 'scores.selectRejected');
      });
      tab.addEventListener('keydown', (event) => {
        this.#onKey(event, tab);
      });
    }
  }

  #onKey(event: KeyboardEvent, tab: HTMLButtonElement): void {
    const tabs = this.#tabs.filter((other) => !other.hidden);
    const i = tabs.indexOf(tab);
    const n = tabs.length;
    const next = event.key === 'ArrowRight' ? (i + 1) % n : event.key === 'ArrowLeft' ? (i - 1 + n) % n : -1;
    const target = next >= 0 ? tabs[next] : undefined;
    if (target === undefined) return;
    event.preventDefault();
    target.focus();
    detach(this.select(target), 'scores.selectRejected');
  }

  async show(): Promise<void> {
    this.#santaTab.hidden = !this.#santa.invited;
    const first = this.#tabs[0];
    if (first !== undefined) await this.select(first);
  }

  async select(tab: HTMLButtonElement): Promise<void> {
    for (const other of this.#tabs) {
      const selected = other === tab;
      other.setAttribute('aria-selected', String(selected));
      other.tabIndex = selected ? 0 : -1;
    }
    this.#panel.setAttribute('aria-labelledby', tab.id);
    const name = tab.dataset['board'];
    if (!isTab(name)) return;
    const request = ++this.#request;
    this.#tables.replaceChildren();
    if (name === 'device') {
      setText(this.#status, '');
      const rows = this.#device().map((s, i) => ({ rank: i + 1, name: s.name, score: s.score, level: s.level, continues: s.continues, assist: s.assist, date: s.date }));
      this.#tables.append(this.#table(t('scores.device'), rows));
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
      setText(this.#status, '');
      for (const r of results) this.#tables.append(this.#table(r.caption, r.entries.map(toRow)));
    } catch (error) {
      if (!(error instanceof LeaderboardError || error instanceof AccountsError)) throw error;
      logger.info('scores.unavailable', errorContext(error));
      if (request === this.#request) setText(this.#status, t('scores.offline'));
    }
  }

  #table(caption: string, rows: readonly Row[]): HTMLElement {
    if (rows.length === 0) return make('p', `${caption}: ${t('scores.empty')}`);
    const table = make('table', undefined, 'score-table');
    table.append(make('caption', caption));
    const head = make('tr');
    for (const key of ['scores.rank', 'scores.name', 'scores.score', 'scores.level', 'scores.continues', 'scores.date'] as const) {
      const th = make('th', t(key));
      th.scope = 'col';
      head.append(th);
    }
    table.append(make('thead'), make('tbody'));
    table.tHead?.append(head);
    const body = table.tBodies[0];
    const date = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'short' });
    for (const row of rows) {
      const tr = make('tr');
      const name = make('td', row.name);
      if (row.assist) name.append(' ', make('span', t('scores.assistMark'), 'assist-mark'));
      tr.append(
        make('td', row.rank.toString(), 'num'),
        name,
        make('td', row.score.toString(), 'num'),
        make('td', row.level.toString(), 'num'),
        make('td', row.continues.toString(), 'num'),
        make('td', date.format(row.date)),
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
  continues: e.continues,
  assist: e.assist,
  date: e.createdAt,
});
