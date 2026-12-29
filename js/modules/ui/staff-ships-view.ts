/** How far each test ship comes, for the page Feedback of Staff tools: all testers together, and one tester. */
import { OWN_SHIP, TEST_SHIP_COUNTS, TEST_SHIPS } from '../../../shared/test-ships.ts';
import type { TesterTeam } from '../../../shared/tester-contract.ts';
import { csvOf } from './csv.ts';
import { make } from './dom.ts';
import { formatNumber } from './hangar-numbers.ts';
import { t } from './i18n.ts';
import { saveFile } from './save-file.ts';
import { duration } from './stats-panel.ts';

type Testers = TesterTeam['testers'];
type Flown = Testers[number]['ships'][number];

const shipName = (level: number): string => (level === OWN_SHIP ? t('testShip.ownShip') : t('testShip.level', { level }));

/** The sums of every tester for one ship, and how many flew it. */
function together(testers: Testers, level: number): Flown & { testers: number } {
  const flown = testers.flatMap((tester) => tester.ships.filter((ship) => ship.level === level));
  const sum = Object.fromEntries(TEST_SHIP_COUNTS.map((count) => [count, flown.reduce((total, ship) => total + ship[count], 0)]));
  return { level, ...sum, testers: flown.length } as Flown & { testers: number };
}

const perRun = (ship: Flown): string => (ship.runs === 0 ? '0' : formatNumber(ship.levels / ship.runs, 1));

/** One line for the page of a tester: each ship with its play time. */
export const flownBy = (tester: Testers[number]): string =>
  tester.ships.length === 0 ? t('testShip.none') : tester.ships.map((ship) => t('testShip.flown', { ship: shipName(ship.level), played: duration(ship.playedS) })).join('; ');

/** Every ship somebody flew, with a table to download; empty when nobody did. */
export function shipResults(testers: Testers): readonly HTMLElement[] {
  const ships = TEST_SHIPS.map((level) => together(testers, level)).filter((ship) => ship.testers > 0);
  if (ships.length === 0) return [];
  const facts = (ship: (typeof ships)[number]): readonly (readonly [string, string])[] => [
    [t('testShip.testers'), formatNumber(ship.testers)],
    [t('testShip.runs'), formatNumber(ship.runs)],
    [t('testShip.levels'), formatNumber(ship.levels)],
    [t('testShip.perRun'), perRun(ship)],
    [t('testShip.bosses'), formatNumber(ship.bosses)],
    [t('testShip.losses'), formatNumber(ship.losses)],
  ];
  const parts = ships.flatMap((ship) => {
    const list = make('dl', undefined, 'holo-facts');
    list.append(...[[t('testShip.played'), duration(ship.playedS)] as const, ...facts(ship)].flatMap(([label, value]) => [make('dt', label), make('dd', value)]));
    return [make('h3', shipName(ship.level)), list];
  });
  const save = make('button', t('feedback.download'), 'holo-button');
  save.type = 'button';
  save.addEventListener('click', () => {
    // Plain numbers, so a spreadsheet can count with them; play time in seconds.
    const head = [t('testShip.ship'), t('testShip.testers'), t('testShip.playedS'), t('testShip.runs'), t('testShip.levels'), t('testShip.bosses'), t('testShip.losses')];
    const rows = ships.map((ship) => [shipName(ship.level), ...[ship.testers, ship.playedS, ship.runs, ship.levels, ship.bosses, ship.losses].map(String)]);
    saveFile('test-ships.csv', csvOf([head, ...rows]), 'text/csv');
  });
  return [make('p', t('testShip.about'), 'holo-note'), ...parts, save];
}
