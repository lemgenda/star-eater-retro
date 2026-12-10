/**
 * Step notation used by data/music.json. A bar is a list of space-separated
 * tokens: a note such as `A4` or `G#5`, `-` to hold the previous note, `.` for
 * a rest, and `x` or `X` (accent) for a hit on an unpitched instrument.
 */

export type Token =
  | { readonly kind: 'note'; readonly midi: number }
  | { readonly kind: 'hit'; readonly accent: boolean }
  | { readonly kind: 'hold' }
  | { readonly kind: 'rest' };

export class NotationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotationError';
  }
}

const SEMITONES: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NOTE = /^([A-G])(#|b)?(-?\d)$/;

/** MIDI number of a note name; A4 is 69. */
export function parseNote(name: string): number {
  const match = NOTE.exec(name);
  const letter = match?.[1];
  const octave = match?.[3];
  if (match === null || letter === undefined || octave === undefined) {
    throw new NotationError(`Not a note: "${name}"`);
  }
  const base = SEMITONES[letter] ?? 0;
  const accidental = match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0;
  return 12 * (Number(octave) + 1) + base + accidental;
}

export const midiToHz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

export function parseToken(text: string): Token {
  if (text === '.') return { kind: 'rest' };
  if (text === '-') return { kind: 'hold' };
  if (text === 'x' || text === 'X') return { kind: 'hit', accent: text === 'X' };
  return { kind: 'note', midi: parseNote(text) };
}

/**
 * Expand one bar to `steps` tokens. A bar shorter than `steps` repeats, so
 * "x . . ." is a four-on-the-floor kick in a 16-step bar.
 */
export function expandBar(bar: string, steps: number): Token[] {
  const tokens = bar.trim().split(/\s+/).map(parseToken);
  if (steps % tokens.length !== 0) {
    throw new NotationError(`Bar "${bar}" has ${tokens.length} tokens, which does not divide ${steps}`);
  }
  return Array.from({ length: steps }, (_, i) => tokens[i % tokens.length] ?? { kind: 'rest' });
}

/** Expand a part's bars to the whole loop; a shorter list of bars repeats. */
export function expandPart(bars: readonly string[], barCount: number, stepsPerBar: number): Token[] {
  if (barCount % bars.length !== 0) {
    throw new NotationError(`${bars.length} bars do not divide a ${barCount}-bar loop`);
  }
  const expanded = bars.map((bar) => expandBar(bar, stepsPerBar));
  const out: Token[] = [];
  for (let i = 0; i < barCount; i++) out.push(...(expanded[i % expanded.length] ?? []));
  return out;
}
