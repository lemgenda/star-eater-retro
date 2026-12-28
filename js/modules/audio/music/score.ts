/**
 * Compiles data/music.json into per-step note events for every variant
 * (design spec Section 17.1). Pure: no Web Audio, so it is fully testable.
 */
import musicJson from '../../../../data/music.json' with { type: 'json' };
import { ConfigError } from '../../config/game-config.ts';
import {
  MUSIC_IDS,
  musicFileSchema,
  type InstrumentDef,
  type MusicFile,
  type MusicId,
} from '../../config/schemas.ts';
import { expandPart, midiToHz, NotationError, type Token } from './notation.ts';

export interface NoteEvent {
  readonly part: string;
  readonly instrument: InstrumentDef;
  /** Pitch in Hz, or null for an unpitched hit (noise or a fixed-pitch drum). */
  readonly hz: number | null;
  /** Length in steps, including held steps. */
  readonly steps: number;
  readonly velocity: number;
  readonly layer: number;
}

export interface CompiledVariant {
  readonly id: MusicId;
  readonly bpm: number;
  readonly stepSeconds: number;
  readonly barSteps: number;
  readonly loopSteps: number;
  readonly layerCount: number;
  /** Events starting on each step of the loop. */
  readonly steps: readonly (readonly NoteEvent[])[];
}

export type Score = Readonly<Record<MusicId, CompiledVariant>>;

const HIT_VELOCITY = 0.7;
const ACCENT_VELOCITY = 1;

const isUnpitched = (instrument: InstrumentDef): boolean =>
  instrument.wave === 'noise' || instrument.fixedHz !== undefined;

function noteEvents(
  part: string,
  tokens: readonly Token[],
  instrument: InstrumentDef,
  transpose: number,
  layer: number,
): { step: number; event: NoteEvent }[] {
  const unpitched = isUnpitched(instrument);
  const out: { step: number; event: NoteEvent }[] = [];
  tokens.forEach((token, step) => {
    if (token.kind === 'rest' || token.kind === 'hold') return;
    if (unpitched !== (token.kind === 'hit')) {
      throw new NotationError(`Part ${part}: ${unpitched ? 'notes on an unpitched' : 'hits on a pitched'} instrument`);
    }
    let length = 1;
    while (tokens[step + length]?.kind === 'hold') length += 1;
    const hz = token.kind === 'note' ? midiToHz(token.midi + transpose) : (instrument.fixedHz ?? null);
    const velocity = token.kind === 'hit' && !token.accent ? HIT_VELOCITY : ACCENT_VELOCITY;
    out.push({ step, event: { part, instrument, hz, steps: length, velocity, layer } });
  });
  return out;
}

function compileVariant(file: MusicFile, id: MusicId, issues: string[]): CompiledVariant {
  const variant = file.variants[id];
  const loopSteps = file.bars * file.stepsPerBar;
  const steps: NoteEvent[][] = Array.from({ length: loopSteps }, () => []);
  variant.layers.forEach((layerParts, layer) => {
    for (const partId of layerParts) {
      const part = file.parts[partId];
      if (part === undefined) {
        issues.push(`${id}: unknown part ${partId}`);
        continue;
      }
      const instrumentId = variant.instruments?.[partId] ?? part.instrument;
      const instrument = file.instruments[instrumentId];
      if (instrument === undefined) {
        issues.push(`${id}: part ${partId} uses unknown instrument ${instrumentId}`);
        continue;
      }
      try {
        const tokens = expandPart(part.bars, file.bars, file.stepsPerBar);
        for (const { step, event } of noteEvents(partId, tokens, instrument, variant.transpose, layer)) {
          steps[step]?.push(event);
        }
      } catch (error) {
        if (!(error instanceof NotationError)) throw error;
        issues.push(`${id}: ${error.message}`);
      }
    }
  });
  for (const partId of Object.keys(variant.instruments ?? {})) {
    if (!variant.layers.flat().includes(partId)) issues.push(`${id}: instrument override for unused part ${partId}`);
  }
  const beatsPerStep = 4 / file.stepsPerBar;
  return {
    id,
    bpm: variant.bpm,
    stepSeconds: (60 / variant.bpm) * beatsPerStep,
    barSteps: file.stepsPerBar,
    loopSteps,
    layerCount: variant.layers.length,
    steps,
  };
}

/** Validate and compile a music file; throws ConfigError listing every problem. */
export function compileScore(raw: unknown): Score {
  const parsed = musicFileSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ConfigError('music', parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
  }
  const issues: string[] = [];
  const entries = MUSIC_IDS.map((id) => [id, compileVariant(parsed.data, id, issues)] as const);
  if (issues.length > 0) throw new ConfigError('music', issues);
  return Object.fromEntries(entries) as Score;
}

/** Events that start on `step` at the given intensity (0 to 2). */
export function eventsAt(variant: CompiledVariant, step: number, intensity: number): NoteEvent[] {
  const events = variant.steps[((step % variant.loopSteps) + variant.loopSteps) % variant.loopSteps] ?? [];
  return events.filter((e) => e.layer <= intensity);
}

let cached: Score | null = null;

/** The game's score, compiled once from data/music.json. */
export function gameScore(): Score {
  cached ??= compileScore(musicJson);
  return cached;
}

/** Intensity of the music after this share (0 to 1) of a level. */
export const levelIntensity = (progress: number): number => musicJson.buildUp.filter((share) => progress >= share).length;

/** Seconds each of several living bosses has its theme. */
export const bossTurn = (): number => musicJson.bossTurn;

/** Seconds one piece fades into the next; checked with the score. */
export const gameCrossfade = (): number => musicJson.crossfade;
