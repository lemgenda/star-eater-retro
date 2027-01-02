/** The training of the Admiral of LemNet: who decides when, what it sees, and what it is paid for. */
import { describe, expect, it, vi } from 'vitest';
import { newBasket, choose, purchaseOf } from '../../js/modules/ai/admiral-view.ts';
import { Rng } from '../../js/modules/core/rng.ts';
import { allowedFleet } from '../../js/modules/lemnet/prices.ts';
import { RULE_ADMIRAL } from '../../js/modules/lemnet/rule-admiral.ts';
import { AdmiralRun, type AdmiralOptions } from '../../tooling/admiral-run.ts';
import { config } from '../helpers/world.ts';

const c = config();
type Result = ReturnType<AdmiralRun['step']>;

/** Plays with random choices the rules allow, up to `steps` decisions. */
function play(options: AdmiralOptions, steps: number, each: (r: Result) => void = () => undefined): Result {
  const rng = new Rng(options.seed);
  const run = new AdmiralRun(c, options);
  let r = run.observe();
  for (let i = 0; i < steps && r.turn !== 'over'; i++) {
    each(r);
    const allowed = (r.buyer?.mask ?? []).flatMap((yes, choice) => (yes === 1 ? [choice] : []));
    const units = Array.from({ length: 15 }, () => ({ go: rng.int(0, 1), x: rng.range(-1, 1), y: rng.range(-1, 1), hold: 0, attack: 0 }));
    const player = { move_dir: rng.int(0, 8), aim_x: 1, aim_y: 0, fire: 1, dash: 0, ion: 0, beam: 0 };
    r = run.step({ choice: allowed.length > 0 ? rng.pick(allowed) : undefined, units, reserve: 0, player });
  }
  return r;
}

describe('the turns of the Admiral', () => {
  it('begin with the buyer, who picks a strategy and then goods until it stops', () => {
    const run = new AdmiralRun(c, { seed: 1, round: 1 });
    expect(run.observe().turn).toBe('buyer');
    expect(run.observe().buyer?.mask).toHaveLength(7);
    let r = run.step({ choice: 0 });
    expect(r.buyer?.mask).toHaveLength(16 + 22 + 1);
    expect(r.buyer?.mask.at(-1)).toBe(0);
    r = run.step({ choice: 0 });
    expect(r.buyer?.basket[0]).toBe(1);
    r = run.step({ choice: 38 });
    expect(r.turn).toBe('commander');
    expect(r.info).toMatchObject({ round: 1, strategy: 'swarm' });
  });

  it('show the buyer the ship of the player before the first round', () => {
    const [bare, strong] = [0, 10].map((ship) => new AdmiralRun(c, { seed: 1, round: 1, ship }).observe().buyer?.state ?? []);
    expect(strong?.[3]).toBeGreaterThan(bare?.[3] ?? 1);
    expect(strong?.[4]).toBeGreaterThan(bare?.[4] ?? 1);
  });

  it('refuse a choice that the mask forbids', () => {
    const run = new AdmiralRun(c, { seed: 1, round: 1 });
    run.step({ choice: 0 });
    expect(() => run.step({ choice: 15 })).toThrow(RangeError);
  });

  it('leave the buying to the fixed rules', () => {
    const turns = new Set<string>();
    play({ seed: 2, buyer: 'rules', rounds: 1, ship: 3 }, 400, (r) => turns.add(r.turn));
    expect(turns).toEqual(new Set(['commander']));
  });

  it('ask the buyer before every round, also after one with a boss', () => {
    const buy = vi.fn(RULE_ADMIRAL.buy);
    const run = new AdmiralRun(c, { seed: 4, round: 3, rounds: 4, ship: 10, commander: 'rules', rules: { ...RULE_ADMIRAL, buy } });
    let r = run.observe();
    const asked: number[] = [];
    while (r.turn !== 'over') {
      const mask = r.buyer?.mask ?? [];
      if (mask.length === 7) asked.push(r.info.round);
      // The flagship, then the dearest goods: a boss in every round.
      r = run.step({ choice: mask.length === 7 ? 6 : mask.lastIndexOf(1, mask.length - 2) < 0 ? mask.length - 1 : mask.lastIndexOf(1, mask.length - 2) });
    }
    expect(r.info.rounds.length).toBeGreaterThan(1);
    expect(r.info.rounds.every(({ strategy }) => strategy === 'flagship')).toBe(true);
    expect(asked).toHaveLength(r.info.rounds.length);
    expect(buy).not.toHaveBeenCalled();
  });

  it('never let the fixed rules give an order in place of the commander', () => {
    const command = vi.fn(RULE_ADMIRAL.command);
    const turns: string[] = [];
    play({ seed: 2, buyer: 'rules', rounds: 2, ship: 3, rules: { ...RULE_ADMIRAL, command } }, 400, (r) => turns.push(r.turn));
    expect(turns.length).toBeGreaterThan(10);
    expect(command).not.toHaveBeenCalled();
  });

  it('leave the orders to the fixed rules', () => {
    const turns = new Set<string>();
    play({ seed: 2, commander: 'rules', rounds: 2, ship: 3 }, 400, (r) => turns.add(r.turn));
    expect(turns).toEqual(new Set(['buyer']));
  });

  it('ask a trained opponent for every step between two orders', () => {
    const turns: string[] = [];
    play({ seed: 3, buyer: 'rules', opponent: 'model' }, 70, (r) => turns.push(r.turn));
    const orders = turns.flatMap((turn, i) => (turn === 'commander' ? [i] : []));
    expect((orders[2] ?? 0) - (orders[1] ?? 0)).toBeGreaterThanOrEqual(15);
    expect((orders[2] ?? 0) - (orders[1] ?? 0)).toBeLessThanOrEqual(17);
  });
});

describe('what the Admiral sees', () => {
  it('keeps its shape and stays finite over a whole run', () => {
    const shapes = new Set<string>();
    play({ seed: 4, round: 25, rounds: 2, ship: 5 }, 600, ({ buyer, commander }) => {
      for (const view of [buyer, commander]) {
        if (view === null) continue;
        shapes.add(Object.entries(view).map(([key, value]: [string, number[] | number[][]]) => `${key} ${String(value.length)}x${String(new Set(value.map((row) => (Array.isArray(row) ? row.length : 1))).size)}`).join(', '));
        expect(Object.values(view).flat(2).every((x: number) => Number.isFinite(x))).toBe(true);
      }
    });
    // The buyer has two masks (strategies and goods), the commander one shape.
    expect(shapes.size).toBe(3);
  }, 20_000);

  it('holds the last four seconds of the player, the newest last', () => {
    let last: number[][] = [];
    play({ seed: 5, buyer: 'rules', ship: 4 }, 40, ({ commander }) => { last = commander?.track ?? last; });
    expect(last).toHaveLength(16);
    expect(last[0]?.some((x) => x !== 0)).toBe(true);
    expect(last.at(-1)).not.toEqual(last[0]);
  });
});

describe('what the Admiral is paid', () => {
  it('gives the commander and the buyer more than nothing when the player falls', () => {
    const total = { buyer: 0, commander: 0 };
    const end = play({ seed: 6, buyer: 'rules', commander: 'model', opponent: 'model', round: 40, ship: 0 }, 6000, ({ rewards }) => {
      total.buyer += rewards.buyer;
      total.commander += rewards.commander;
    });
    expect(end.info.playerLost).toBe(true);
    expect(end.terminated).toBe(true);
    expect(total.commander + end.rewards.commander).toBeGreaterThan(3);
    expect(end.rewards.buyer).toBeGreaterThan(5);
  });

  it('ends after the rounds asked for', () => {
    const end = play({ seed: 7, buyer: 'rules', commander: 'rules', rounds: 1, ship: 6 }, 10);
    expect(end).toMatchObject({ turn: 'over', truncated: true, terminated: false });
  });
});

describe('a purchase by the model', () => {
  it('is allowed whatever it chooses within its mask', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rng = new Rng(seed);
      const round = rng.int(1, 70);
      const run = new AdmiralRun(c, { seed, round, commander: 'rules' });
      const basket = newBasket(c, round);
      let mask = run.observe().buyer?.mask ?? [];
      for (let done = false; !done;) {
        const choice = rng.pick(mask.flatMap((yes, i) => (yes === 1 ? [i] : [])));
        done = choose(c, basket, choice);
        if (!done) mask = run.step({ choice }).buyer?.mask ?? [];
      }
      expect(allowedFleet(c, round, purchaseOf(basket).fleet)).toBe(true);
    }
  });
});

describe('the report of the rounds', () => {
  it('names every finished round when the fixed rules play both sides', () => {
    const { info } = new AdmiralRun(c, { seed: 901, buyer: 'rules', commander: 'rules', round: 10, rounds: 4, ship: 4 }).observe();
    expect(info.rounds.map(({ round }) => round)).toEqual([10, 11, 12, 13].slice(0, info.rounds.length));
    expect(info.rounds.at(-1)?.round).toBe(info.round);
    expect(info.rounds.at(-1)?.won).toBe(info.playerLost);
    expect(info.rounds.slice(0, -1).every(({ won }) => !won)).toBe(true);
    for (const { damage, budget, spent, strategy } of info.rounds) {
      expect(damage).toBeGreaterThanOrEqual(0);
      expect(spent).toBeLessThanOrEqual(budget + 1e-9);
      expect(strategy).not.toBeNull();
    }
  }, 20_000);

  it('pays the buyer for a round with bosses that the player wins', () => {
    const run = new AdmiralRun(c, { seed: 2, commander: 'rules', round: 20, rounds: 1, ship: 4 });
    run.step({ choice: 6 });
    const firstBoss = run.observe().buyer?.mask.findIndex((yes, good) => yes === 1 && good >= 16) ?? -1;
    run.step({ choice: firstBoss });
    const last = run.observe().buyer?.mask.length;
    const end = run.observe().turn === 'buyer' && last !== undefined ? run.step({ choice: last - 1 }) : run.observe();
    expect(end.info).toMatchObject({ strategy: 'flagship', playerLost: false });
    expect(end.truncated).toBe(true);
    expect(end.info.rounds).toHaveLength(1);
    expect(end.info.damage).toBeGreaterThan(0);
    expect(end.rewards.buyer).toBeGreaterThan(0);
  }, 20_000);

  it('counts a round in which the player took no damage', () => {
    const runs = [1, 2, 3].map((seed) => new AdmiralRun(c, { seed, buyer: 'rules', commander: 'rules', round: 1, rounds: 3, ship: 6 }).observe().info);
    for (const { round, rounds } of runs) expect(rounds).toHaveLength(round);
    const reports = runs.flatMap(({ rounds }) => rounds);
    expect(reports.some(({ damage }) => damage === 0)).toBe(true);
  }, 20_000);
});
