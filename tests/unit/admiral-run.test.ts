/** The training of the Admiral of LemNet: who decides when, what it sees, and what it is paid for. */
import { describe, expect, it } from 'vitest';
import { newBasket, choose, purchaseOf } from '../../js/modules/ai/admiral-view.ts';
import { Rng } from '../../js/modules/core/rng.ts';
import { allowedFleet } from '../../js/modules/lemnet/prices.ts';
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
