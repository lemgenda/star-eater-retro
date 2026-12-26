/** The high scores of Santa Adventure: one point per Present. */
import type { SantaStatus } from '../../../shared/santa-contract.ts';
import { make } from './dom.ts';
import { t } from './i18n.ts';

export function santaTable(board: SantaStatus['board']): HTMLElement {
  if (board.length === 0) return make('p', `${t('santa.board')}: ${t('scores.empty')}`);
  const table = make('table', undefined, 'score-table');
  const head = make('tr');
  for (const key of ['scores.rank', 'scores.name', 'santa.presents', 'scores.level'] as const) {
    const cell = make('th', t(key));
    cell.scope = 'col';
    head.append(cell);
  }
  const top = make('thead');
  top.append(head);
  const body = make('tbody');
  for (const row of board) {
    const line = make('tr');
    line.append(make('td', row.rank.toString(), 'num'), make('td', row.name), make('td', row.presents.toString(), 'num'), make('td', row.level.toString(), 'num'));
    body.append(line);
  }
  table.append(make('caption', t('santa.board')), top, body);
  return table;
}
