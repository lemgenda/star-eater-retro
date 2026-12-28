/** The beta team on the page Feedback of Staff tools: how much and how well each tester plays. */
import type { TesterTeam } from '../../../shared/tester-contract.ts';
import { byId, make, setText } from './dom.ts';
import type { HoloPages } from './holo/holo-pages.ts';
import { getLocale, t } from './i18n.ts';
import { flownBy } from './staff-ships-view.ts';
import { duration } from './stats-panel.ts';

type Tester = TesterTeam['testers'][number];

const count = (value: number): string => new Intl.NumberFormat(getLocale()).format(value);
const mark = (skill: number | null): string => (skill === null ? t('team.unknown') : t('team.mark', { skill }));

function facts(tester: Tester): readonly (readonly [string, string])[] {
  const { shots, hits } = tester;
  return [
    [t('team.played'), duration(tester.playedS)],
    [t('team.skill'), mark(tester.skill)],
    [t('team.claimed'), mark(tester.claimed)],
    [t('team.accuracy'), shots === 0 ? t('team.unknown') : new Intl.NumberFormat(getLocale(), { style: 'percent' }).format(Math.min(1, hits / shots))],
    [t('team.bestLevel'), count(tester.bestLevel)],
    [t('team.surveys'), count(tester.surveys)],
    [t('team.reports'), count(tester.reports)],
    [t('testShip.flownHeading'), flownBy(tester)],
  ];
}

/** One row for a tester, which opens the page of that tester. */
export function teamRow(tester: Tester, pages: Pick<HoloPages, 'enter'>, opened: (tester: Tester) => void): HTMLLIElement {
  const name = tester.nickname ?? t('feedback.gone');
  const pick = make('button', undefined, 'holo-go');
  pick.type = 'button';
  pick.append(make('span', name), make('small', t('team.row', { played: duration(tester.playedS), skill: mark(tester.skill) })));
  pick.addEventListener('click', () => {
    setText(byId('staff-tester-name', HTMLElement), name);
    const since = new Intl.DateTimeFormat(getLocale(), { dateStyle: 'medium' }).format(new Date(tester.since));
    setText(byId('staff-tester-since', HTMLElement), t('team.since', { date: since }));
    byId('staff-tester-facts', HTMLElement).replaceChildren(...facts(tester).flatMap(([label, value]) => [make('dt', label), make('dd', value)]));
    opened(tester);
    pages.enter('staff-tester-page', pick);
  });
  const item = make('li');
  item.append(pick);
  return item;
}
