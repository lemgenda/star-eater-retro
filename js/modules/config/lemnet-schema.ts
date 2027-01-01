/** LemNet (data/lemnet.json): the budget of the Admiral and what each strategy buys. */
import * as z from 'zod';
import { bossAttackIdSchema, bossIdSchema, enemyTypeIdSchema } from './schemas.ts';

export const STRATEGY_IDS = ['swarm', 'crossfire', 'hammer', 'siege', 'elite', 'ambush', 'flagship'] as const;
export type StrategyId = (typeof STRATEGY_IDS)[number];

const ATTACK_KINDS = ['ram', 'burst', 'beam', 'dual'] as const;

const positive = z.number().positive();
const share = z.number().min(0).max(1);
const weight = z.number().min(0);

const strategySchema = z.object({
  /** How many ships it wants: `start` in round 1, then `perRound` more, up to `most`. */
  ships: z.object({ start: z.int().min(1), perRound: positive, most: z.int().min(1) }),
  /** How gladly it buys ships by their attack. */
  kinds: z.object({ ram: weight, burst: weight, beam: weight, dual: weight }),
  /** It cannot do without at least one of each. */
  needs: z.array(z.enum(ATTACK_KINDS)),
  /** The part of the ships that waits for a signal. */
  heldBack: share,
  boss: z.boolean(),
});

export const lemnetFileSchema = z.object({
  /** Counted in the price of one ship: `start` of them in round 1, `perRound` more each round, up to a price of `most`. */
  budget: z.object({ unit: enemyTypeIdSchema, start: positive, perRound: positive, most: positive }),
  /** What a boss costs, and a mini boss with one of its skills: from test flights against ships of a known price. */
  /** The share of a boss's hull an Azure Bomb removes; the prices were measured with it. */
  bombShare: positive.max(1),
  bossPrices: z.record(bossIdSchema, z.object({ whole: positive, skills: z.partialRecord(bossAttackIdSchema, positive) })),
  /** Seconds the card of the strategy and the card of the result stay; nobody fights meanwhile. */
  cards: z.object({ before: positive, after: positive }),
  /** Ships on the field at once; the others wait. */
  field: z.int().min(1),
  /** Ships that may attack at once. */
  attackTokens: z.int().min(1),
  /** Seconds between two orders to a ship. */
  orderEvery: positive,
  /** Seconds after which the Admiral judges its tactic. */
  patience: positive,
  strategies: z.record(z.enum(STRATEGY_IDS), strategySchema),
  flagship: z.object({
    /** The part of the budget that goes to bosses. */
    bossShare: share,
    mostMinis: z.int().min(1),
  }),
  /** The ships held back come after this many seconds at the latest. */
  ambush: z.object({ waitAtMost: positive }),
  /** How much more often a strategy is chosen that did well. */
  choice: z.object({ successWeight: positive }),
});

export type LemnetRules = z.infer<typeof lemnetFileSchema>;
export type StrategyRules = z.infer<typeof strategySchema>;
