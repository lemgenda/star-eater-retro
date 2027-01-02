/**
 * The two trained models of the Admiral of LemNet: the buyer and the
 * commander. The trainer writes them into one file
 * (`training/rl/export_admiral_game.py` of the training suite): the length of
 * the header, the header with the name and shape of every tensor, then the
 * numbers. Pure: a model keeps nothing between two calls.
 */
import * as z from 'zod';
import type { BuyerView, CommanderView } from './admiral-view.ts';
import { block, gru, join, linear, Weights } from './neural-layers.ts';

const SIZE = { track: 12, trackOut: 64, embed: 128, buyer: 128, commander: 192, buyerState: 31, basket: 38, strategies: 7, state: 34, unit: 17, attacks: 17 } as const;
const BYTES = 4;
const headerSchema = z.record(z.string(), z.array(z.int().positive()));

type BuyerInput = Pick<BuyerView, 'state' | 'basket' | 'track'>;
type CommanderInput = Omit<CommanderView, 'attack_mask'>;

interface BuyerAnswer {
  readonly strategy: Float32Array;
  readonly buy: Float32Array;
  readonly memory: Float32Array;
}

/** What the commander thinks of one unit: numbers above 0 mean yes. */
export interface UnitAnswer {
  readonly go: number;
  readonly x: number;
  readonly y: number;
  readonly hold: number;
  readonly attack: Float32Array;
}

interface CommanderAnswer {
  /** In the order of the rows; null where there is no unit. */
  readonly units: readonly (UnitAnswer | null)[];
  readonly reserve: number;
  readonly memory: Float32Array;
}

export interface AdmiralModel {
  readonly buyer: (input: BuyerInput, memory: Float32Array) => BuyerAnswer;
  readonly commander: (input: CommanderInput, memory: Float32Array) => CommanderAnswer;
}

export const emptyMemory = (side: 'buyer' | 'commander'): Float32Array => new Float32Array(SIZE[side]);

/** Reads the file of the trainer; a file that is cut off or not its own is refused. */
export function readWeights(file: ArrayBuffer): Weights {
  const headerBytes = file.byteLength < BYTES ? Infinity : new DataView(file).getUint32(0, true);
  let at = BYTES + headerBytes;
  if (at > file.byteLength || at % BYTES !== 0) throw new RangeError('This is not a file of the trained Admiral');
  const header = headerSchema.parse(JSON.parse(new TextDecoder().decode(new Uint8Array(file, BYTES, headerBytes))));
  const sizes = Object.entries(header).map(([name, shape]) => ({ name, shape, count: shape.reduce((a, b) => a * b, 1) }));
  const expected = at + BYTES * sizes.reduce((sum, { count }) => sum + count, 0);
  if (expected !== file.byteLength) throw new RangeError(`The trained Admiral has ${String(file.byteLength)} bytes, not ${String(expected)}`);
  return new Weights(new Map(sizes.map(({ name, shape, count }) => {
    const data = new Float32Array(file, at, count);
    if (!data.every(Number.isFinite)) throw new RangeError(`"${name}" of the trained Admiral holds numbers that are none`);
    at += count * BYTES;
    return [name, { shape, data }];
  })));
}

/** Reads the last movements of the player, the oldest first, into one memory. */
function trackReader(weights: Weights, side: string): (track: readonly (readonly number[])[]) => Float32Array {
  const enter = block(weights, `${side}.track_enc.proj`, 0, SIZE.track, SIZE.trackOut);
  const remember = gru(weights, `${side}.track_enc.gru`, SIZE.trackOut, SIZE.trackOut);
  return (track) => track.reduce<Float32Array>((memory, row) => remember(enter(Float32Array.from(row)), memory), new Float32Array(SIZE.trackOut));
}

function buyerOf(weights: Weights): AdmiralModel['buyer'] {
  const readTrack = trackReader(weights, 'buyer');
  const readState = block(weights, 'buyer.state_enc', 0, SIZE.buyerState + SIZE.basket, SIZE.embed);
  const think = gru(weights, 'buyer.gru', SIZE.embed + SIZE.trackOut, SIZE.buyer);
  const strategy = linear(weights, 'buyer.strategy_head', SIZE.buyer, SIZE.strategies);
  const buy = linear(weights, 'buyer.buy_head', SIZE.buyer, SIZE.basket + 1);
  return (input, before) => {
    const memory = think(join(readState(join(input.state, input.basket)), readTrack(input.track)), before);
    return { strategy: strategy(memory), buy: buy(memory), memory };
  };
}

function commanderOf(weights: Weights): AdmiralModel['commander'] {
  const readTrack = trackReader(weights, 'commander');
  const readState = block(weights, 'commander.state_enc', 0, SIZE.state, SIZE.embed);
  const unitFirst = block(weights, 'commander.unit_enc', 0, SIZE.unit, SIZE.embed);
  const unitSecond = block(weights, 'commander.unit_enc', 3, SIZE.embed, SIZE.embed);
  const think = gru(weights, 'commander.gru', 2 * SIZE.embed + SIZE.trackOut, SIZE.commander);
  const decide = block(weights, 'commander.unit_dec', 0, SIZE.unit + SIZE.embed + SIZE.commander, SIZE.embed);
  const head = (name: string, size: number) => linear(weights, `commander.${name}_head`, SIZE.embed, size);
  const [go, xy, hold, attack] = [head('go', 1), head('xy', 2), head('hold', 1), head('attack', SIZE.attacks)];
  const reserve = linear(weights, 'commander.reserve_head', SIZE.commander, 1);
  return (input, before) => {
    // Rows without a unit count for nothing, so they are not calculated.
    const units = input.units.map((row, i) => (input.unit_mask[i] === 1 ? { row, seen: unitSecond(unitFirst(Float32Array.from(row))) } : null));
    const there = units.filter((unit) => unit !== null);
    const fleet = new Float32Array(SIZE.embed).map((_, i) => there.reduce((sum, { seen }) => sum + (seen[i] ?? 0), 0) / Math.max(1, there.length));
    const memory = think(join(readState(Float32Array.from(input.state)), fleet, readTrack(input.track)), before);
    return {
      units: units.map((unit): UnitAnswer | null => {
        if (unit === null) return null;
        const thought = decide(join(unit.row, unit.seen, memory));
        const [x = 0, y = 0] = xy(thought);
        return { go: go(thought)[0] ?? 0, x: Math.tanh(x), y: Math.tanh(y), hold: hold(thought)[0] ?? 0, attack: attack(thought) };
      }),
      reserve: reserve(memory)[0] ?? 0,
      memory,
    };
  };
}

export const admiralModel = (weights: Weights): AdmiralModel => ({ buyer: buyerOf(weights), commander: commanderOf(weights) });
