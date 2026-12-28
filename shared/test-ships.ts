/**
 * Test ships: a beta tester flies Survival with every upgrade at one level,
 * and the statistics keep how far each level comes. Shared by the game, which
 * counts, and the Worker, which accepts and sums.
 */
import arsenalJson from '../data/arsenal.json' with { type: 'json' };

/** The highest level of a test ship: the last rank of every mastery track. */
export const TEST_SHIP_MAX: number = arsenalJson.masteryRanks;
/** Hours of play as a tester that open the test ships. */
export const TEST_SHIP_HOURS = 6;
/** The place of the tester's own ship beside the levels, to compare them with. */
export const OWN_SHIP = 0;

export const TEST_SHIP_COUNTS = ['runs', 'playedS', 'levels', 'bosses', 'losses'] as const;
export type TestShipCount = (typeof TEST_SHIP_COUNTS)[number];

export const TEST_SHIP_FAMILY = 'testShip';
export const testShipKey = (level: number, count: TestShipCount): string => `${TEST_SHIP_FAMILY}.${level.toString()}.${count}`;

/** `OWN_SHIP` and every level, in order. */
export const TEST_SHIPS: readonly number[] = Array.from({ length: TEST_SHIP_MAX + 1 }, (_, level) => level);
