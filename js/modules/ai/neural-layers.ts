/**
 * The layers a small trained model is made of, in plain TypeScript: enough to
 * run the Admiral of LemNet without a runtime of WebAssembly and without a
 * wider security policy. They calculate what PyTorch calculates. Pure.
 */
type Layer = (input: Float32Array) => Float32Array;
/** Takes one input and the memory of the last step; the answer is the new memory. */
type Recurrent = (input: Float32Array, memory: Float32Array) => Float32Array;

/** Named numbers of a trained model. */
export class Weights {
  readonly #tensors: ReadonlyMap<string, { readonly shape: readonly number[]; readonly data: Float32Array }>;

  constructor(tensors: ReadonlyMap<string, { readonly shape: readonly number[]; readonly data: Float32Array }>) {
    this.#tensors = tensors;
  }

  /** The numbers under `name`, which must have this shape. */
  get(name: string, ...shape: readonly number[]): Float32Array {
    const found = this.#tensors.get(name);
    if (found === undefined) throw new RangeError(`The model has no "${name}"`);
    if (found.shape.join() !== shape.join()) throw new RangeError(`"${name}" of the model is ${found.shape.join(' x ')}, not ${shape.join(' x ')}`);
    return found.data;
  }
}

const EPSILON = 1e-5;
const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

export function join(...parts: readonly ArrayLike<number>[]): Float32Array {
  const all = new Float32Array(parts.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
}

/**
 * Every row of `weight` times `input`, plus `bias`. Nearly all the time of a
 * model passes here: four sums side by side, so that the processor need not
 * wait for one before it adds to it again, take half as long as one.
 */
function multiply(weight: Float32Array, bias: Float32Array, input: Float32Array): Float32Array {
  const out = new Float32Array(bias.length);
  const width = input.length;
  const even = width - (width % 4);
  let at = 0;
  for (let row = 0; row < out.length; row++) {
    let a = 0;
    let b = 0;
    let c = 0;
    let d = 0;
    for (let i = 0; i < even; i += 4, at += 4) {
      a += (weight[at] ?? 0) * (input[i] ?? 0);
      b += (weight[at + 1] ?? 0) * (input[i + 1] ?? 0);
      c += (weight[at + 2] ?? 0) * (input[i + 2] ?? 0);
      d += (weight[at + 3] ?? 0) * (input[i + 3] ?? 0);
    }
    for (let i = even; i < width; i++, at++) a += (weight[at] ?? 0) * (input[i] ?? 0);
    out[row] = (bias[row] ?? 0) + a + b + c + d;
  }
  return out;
}

export function linear(weights: Weights, name: string, from: number, to: number): Layer {
  const weight = weights.get(`${name}.weight`, to, from);
  const bias = weights.get(`${name}.bias`, to);
  return (input) => {
    if (input.length !== from) throw new RangeError(`"${name}" takes ${String(from)} numbers, not ${String(input.length)}`);
    return multiply(weight, bias, input);
  };
}

/** A linear layer, its numbers brought to the same scale, and the SiLU curve: layers `first` and `first + 1` under `name`. */
export function block(weights: Weights, name: string, first: number, from: number, to: number): Layer {
  const apply = linear(weights, `${name}.${String(first)}`, from, to);
  const scale = weights.get(`${name}.${String(first + 1)}.weight`, to);
  const shift = weights.get(`${name}.${String(first + 1)}.bias`, to);
  return (input) => {
    const out = apply(input);
    const mean = out.reduce((sum, x) => sum + x, 0) / to;
    const spread = Math.sqrt(out.reduce((sum, x) => sum + (x - mean) ** 2, 0) / to + EPSILON);
    return out.map((x, i) => {
      const y = ((x - mean) / spread) * (scale[i] ?? 0) + (shift[i] ?? 0);
      return y * sigmoid(y);
    });
  };
}

/** A gated recurrent unit: what it keeps of its memory and what it takes in. */
export function gru(weights: Weights, name: string, from: number, size: number): Recurrent {
  const part = (kind: string, width: number): Layer => {
    // PyTorch keeps the three gates in one table and names them in its own way.
    const weight = weights.get(`${name}.weight_${kind}_l0`, 3 * size, width);
    const bias = weights.get(`${name}.bias_${kind}_l0`, 3 * size);
    return linear(new Weights(new Map([['gates.weight', { shape: [3 * size, width], data: weight }], ['gates.bias', { shape: [3 * size], data: bias }]])), 'gates', width, 3 * size);
  };
  const ofInput = part('ih', from);
  const ofMemory = part('hh', size);
  return (input, memory) => {
    const x = ofInput(input);
    const h = ofMemory(memory);
    return memory.map((old, i) => {
      const reset = sigmoid((x[i] ?? 0) + (h[i] ?? 0));
      const keep = sigmoid((x[size + i] ?? 0) + (h[size + i] ?? 0));
      const fresh = Math.tanh((x[2 * size + i] ?? 0) + reset * (h[2 * size + i] ?? 0));
      return (1 - keep) * fresh + keep * old;
    });
  };
}
