/** LemNet: the prices of the units, the budget of a round and what the Admiral buys by fixed rules. */
import { describe, expect, it } from 'vitest';
import { enemyDef } from '../../js/modules/config/game-config.ts';
import { STRATEGY_IDS } from '../../js/modules/config/lemnet-schema.ts';
import { Rng } from '../../js/modules/core/rng.ts';
import { allowedFleet, bossPrices, fleetPrice, roundBudget, shipPrices } from '../../js/modules/lemnet/prices.ts';
import { buyFleet, chooseStrategy, possibleStrategies } from '../../js/modules/lemnet/rule-buyer.ts';
import { config } from '../helpers/world.ts';

const c = config();
const ROUNDS = [1, 2, 3, 5, 8, 13, 21, 34, 52, 80];

describe('the budget of a round', () => {
  it('is the price of three teal Rammers at first, one more each round, and 60 at most', () => {
    const rammer = shipPrices(c).find(({ type }) => type === 'rammer.teal')?.price ?? 0;
    expect(roundBudget(c, 1)).toBeCloseTo(3 * rammer);
    expect(roundBudget(c, 2) - roundBudget(c, 1)).toBeCloseTo(rammer);
    expect(roundBudget(c, 51)).toBeLessThan(60);
    expect(roundBudget(c, 52)).toBe(60);
  });

  it('prices bosses by what they take off a pilot: the big one of the last level is the dearest, but not beyond the limit', () => {
    const big = bossPrices(c).filter(({ skill }) => skill === null).sort((a, b) => b.price - a.price);
    expect(big[0]?.boss).toBe('cosmicHorror');
    expect(big[0]?.price).toBeLessThan(c.lemnet.budget.most);
    expect(big.at(-1)?.boss).toBe('meteorCommander');
  });

  it('gives every ship and boss a price', () => {
    expect(shipPrices(c)).toHaveLength(16);
    expect(bossPrices(c)).toHaveLength(5 + 17);
    for (const { price } of [...shipPrices(c), ...bossPrices(c)]) expect(price).toBeGreaterThan(1);
  });
});

describe('the Admiral that follows rules', () => {
  it.each(STRATEGY_IDS)('buys an allowed fleet for %s in every round that can carry it out', (strategy) => {
    const rounds = ROUNDS.filter((round) => possibleStrategies(c, round).includes(strategy));
    expect(rounds.length).toBeGreaterThan(5);
    for (const round of rounds) {
      for (let seed = 1; seed <= 20; seed++) {
        const fleet = buyFleet(c, new Rng(seed), round, strategy);
        expect(allowedFleet(c, round, fleet), `round ${String(round)}, seed ${String(seed)}`).toBe(true);
        expect(fleet.ships.length).toBeGreaterThan(0);
        expect(fleet.bosses.length > 0).toBe(strategy === 'flagship');
        const kinds = fleet.ships.map((type) => enemyDef(c, type).attack.kind);
        for (const need of c.lemnet.strategies[strategy].needs) expect(kinds).toContain(need);
      }
    }
  });

  it('leaves little of the budget unused', () => {
    for (const round of ROUNDS) {
      for (const strategy of possibleStrategies(c, round)) {
        const spent = Array.from({ length: 20 }, (_, seed) => fleetPrice(c, buyFleet(c, new Rng(seed + 1), round, strategy)));
        const mean = spent.reduce((sum, price) => sum + price, 0) / spent.length;
        expect(mean / roundBudget(c, round), `${strategy}, round ${String(round)}`).toBeGreaterThan(0.6);
      }
    }
  });

  it('buys many cheap ships for a swarm and few strong ones for an elite strike', () => {
    const swarm = buyFleet(c, new Rng(5), 15, 'swarm').ships;
    const elite = buyFleet(c, new Rng(5), 15, 'elite').ships;
    expect(swarm.length).toBeGreaterThan(elite.length * 1.5);
  });

  it('buys the same for the same seed', () => {
    expect(buyFleet(c, new Rng(9), 12, 'ambush')).toEqual(buyFleet(c, new Rng(9), 12, 'ambush'));
  });

  it('changes its strategy every round and prefers one that did well', () => {
    const rng = new Rng(3);
    const chosen = Array.from({ length: 300 }, () => chooseStrategy(c, rng, 10, { swarm: 1, siege: 0 }, 'elite'));
    expect(chosen).not.toContain('elite');
    const times = (id: string): number => chosen.filter((one) => one === id).length;
    expect(times('swarm')).toBeGreaterThan(times('siege') * 1.5);
  });
});

describe('the rules for a fleet', () => {
  const mini = { boss: 'meteorCommander', skill: 'bigMeteor' } as const;
  const big = { boss: 'meteorCommander', skill: null } as const;

  it('refuse an empty fleet, one that is too dear, and a big boss beside another', () => {
    expect(allowedFleet(c, 1, { ships: [], bosses: [] })).toBe(false);
    expect(allowedFleet(c, 1, { ships: ['rammer.teal', 'rammer.teal', 'rammer.teal'], bosses: [] })).toBe(true);
    expect(allowedFleet(c, 1, { ships: ['destroyer.pink'], bosses: [] })).toBe(false);
    expect(allowedFleet(c, 40, { ships: [], bosses: [big] })).toBe(true);
    expect(allowedFleet(c, 40, { ships: [], bosses: [big, mini] })).toBe(false);
  });

  it('know no mini boss with a skill it does not have', () => {
    expect(() => fleetPrice(c, { ships: [], bosses: [{ boss: 'meteorCommander', skill: 'laserGrid' }] })).toThrow(RangeError);
  });
});
