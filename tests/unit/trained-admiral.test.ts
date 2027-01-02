/** The trained Admiral in the game: it calculates what the trainer calculates, keeps the rules, and is refused when its file is broken. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import * as z from 'zod';
import { admiralModel, emptyMemory, readWeights } from '../../js/modules/ai/admiral-model.ts';
import { trainedAdmiral } from '../../js/modules/ai/trained-admiral.ts';
import { loadAdmiral } from '../../js/modules/app/admiral-loader.ts';
import { Rng } from '../../js/modules/core/rng.ts';
import { allowedFleet } from '../../js/modules/lemnet/prices.ts';
import type { Orders, Purchase } from '../../js/modules/lemnet/lemnet-state.ts';
import { AdmiralRun } from '../../tooling/admiral-run.ts';
import { config } from '../helpers/world.ts';

const ROOT = join(import.meta.dirname, '../..');
const bytes = readFileSync(join(ROOT, 'public/models/lemnet_admiral.bin'));
const file = (length = bytes.length): ArrayBuffer => Uint8Array.from(bytes.subarray(0, length)).buffer;
const model = admiralModel(readWeights(file()));

const row = z.array(z.number());
const table = z.array(row);
const reference = z
  .object({
    buyer: z.array(z.object({ state: row, basket: row, track: table, strategy: row, buy: row })),
    commander: z.array(z.object({ state: row, units: table, unit_mask: row, track: table, go: row, xy: table, hold: row, attack: table, reserve: z.number() })),
  })
  .parse(JSON.parse(readFileSync(join(ROOT, 'tests/fixtures/admiral-reference.json'), 'utf8')));

/** The trainer calculates with 32 bits and writes six digits. */
const expectSame = (got: ArrayLike<number>, wanted: readonly number[]): void => {
  expect(got).toHaveLength(wanted.length);
  wanted.forEach((value, i) => {
    expect(Math.abs((got[i] ?? NaN) - value)).toBeLessThan(1e-4);
  });
};

describe('the arithmetic', () => {
  it('of the buyer is that of the trainer, step after step', () => {
    let memory = emptyMemory('buyer');
    for (const step of reference.buyer) {
      const answer = model.buyer(step, memory);
      memory = answer.memory;
      expectSame(answer.strategy, step.strategy);
      expectSame(answer.buy, step.buy);
    }
  });

  it('of the commander is that of the trainer, for every unit that is there', () => {
    let memory = emptyMemory('commander');
    for (const step of reference.commander) {
      const answer = model.commander(step, memory);
      memory = answer.memory;
      expectSame([answer.reserve], [step.reserve]);
      answer.units.forEach((unit, i) => {
        expect(unit === null).toBe(step.unit_mask[i] === 0);
        if (unit === null) return;
        expectSame([unit.go, unit.hold, unit.x, unit.y], [step.go[i] ?? NaN, step.hold[i] ?? NaN, ...(step.xy[i] ?? [])]);
        expectSame(unit.attack, step.attack[i] ?? []);
      });
    }
  });
});

describe('the file', () => {
  it.each([[0], [3], [2000], [bytes.length - 4]])('is refused when only %i bytes arrived', (length) => {
    expect(() => readWeights(file(length))).toThrow(RangeError);
  });

  it('is refused when it is a page of the site', () => {
    expect(() => readWeights(new TextEncoder().encode('<!DOCTYPE html><html lang="en"></html>').buffer)).toThrow(RangeError);
  });

  it('is refused when it lacks a part of the model', () => {
    const weights = readWeights(file());
    expect(() => weights.get('buyer.value_head.weight', 1, 128)).toThrow('has no');
    expect(() => weights.get('buyer.buy_head.bias', 40)).toThrow('is 39, not 40');
  });

  it('is asked for again after a failure, and once it is there no more', async () => {
    const get = vi.fn<typeof fetch>().mockResolvedValueOnce(new Response(null, { status: 404 })).mockResolvedValue(new Response(file()));
    await expect(loadAdmiral(get)).rejects.toThrow('404');
    expect((await loadAdmiral(get)).trained).toBe(true);
    await loadAdmiral(get);
    expect(get).toHaveBeenCalledTimes(2);
  });
});

/** Two rounds against the test pilot, with everything the Admiral decided. */
function play(seed: number) {
  const c = config();
  const admiral = trainedAdmiral(model, new Rng(seed));
  const bought: { readonly round: number; readonly purchase: Purchase }[] = [];
  const orders: Orders[] = [];
  const run = new AdmiralRun(c, {
    seed, buyer: 'rules', commander: 'rules', round: 12, rounds: 2, ship: 8,
    rules: {
      trained: true,
      buy: (world, state, round) => {
        const purchase = admiral.buy(world, state, round);
        bought.push({ round, purchase });
        return purchase;
      },
      command: (world, state) => {
        const given = admiral.command(world, state);
        orders.push(given);
        return given;
      },
    },
  });
  return { c, bought, orders, result: run.observe() };
}

describe('a run', () => {
  it('is fought with fleets the rules allow and orders inside the arena', () => {
    const { c, bought, orders, result } = play(5);
    expect(result.turn).toBe('over');
    expect(bought.length).toBeGreaterThan(0);
    for (const { round, purchase } of bought) expect(allowedFleet(c, round, purchase.fleet)).toBe(true);
    const goals = orders.flatMap(({ ships, bosses }) => [...ships.values(), ...bosses.values()].flatMap(({ goal }) => (goal === null ? [] : [goal])));
    expect(goals.length).toBeGreaterThan(0);
    const { width, height } = c.rules.arena;
    expect(goals.every(({ x, y }) => x >= 0 && x <= width && y >= 0 && y <= height)).toBe(true);
  }, 60_000);

  it('goes the same way for the same seed', () => {
    expect(play(6).result.info).toEqual(play(6).result.info);
  }, 60_000);
});
