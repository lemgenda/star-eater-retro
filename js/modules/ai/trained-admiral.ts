/**
 * The trained Admiral of LemNet in the game. It draws its choices at random,
 * each as likely as the model rates it, because it was trained and measured
 * that way (docs/architecture/lemnet-rollout-plan.md). Its random numbers are
 * its own, so the world keeps its course.
 */
import type { Rng } from '../core/rng.ts';
import type { Admiral, LemnetState } from '../lemnet/lemnet-state.ts';
import { emptyMemory, type AdmiralModel, type UnitAnswer } from './admiral-model.ts';
import { choose, newBasket, ordersOf, purchaseOf, viewForBuyer, viewForCommander, type UnitChoice } from './admiral-view.ts';

/** How far an order strays from the place the model names, as in the training. */
const SPREAD = 0.3;
const IDLE: UnitChoice = { go: 0, x: 0, y: 0, hold: 0, attack: 0 };

/** One of the allowed choices. */
function draw(rng: Rng, scores: Float32Array, mask: readonly number[]): number {
  const allowed = mask.flatMap((yes, value) => (yes === 1 ? [{ value, score: scores[value] ?? 0 }] : []));
  const best = Math.max(...allowed.map(({ score }) => score));
  return rng.weighted(allowed.map(({ value, score }) => ({ value, weight: Math.exp(score - best) })));
}

const says = (rng: Rng, score: number): boolean => rng.chance(1 / (1 + Math.exp(-score)));

/** A number of the normal distribution (Box and Muller). */
const gauss = (rng: Rng): number => Math.sqrt(-2 * Math.log(1 - rng.float())) * Math.cos(2 * Math.PI * rng.float());

const near = (rng: Rng, place: number): number => Math.max(-1, Math.min(1, place + SPREAD * gauss(rng)));

function choiceOf(rng: Rng, answer: UnitAnswer | null, attacks: readonly number[]): UnitChoice {
  if (answer === null) return IDLE;
  return { go: says(rng, answer.go) ? 1 : 0, x: near(rng, answer.x), y: near(rng, answer.y), hold: says(rng, answer.hold) ? 1 : 0, attack: draw(rng, answer.attack, attacks) };
}

/** An Admiral for one run: what it remembers of the player ends with it. */
export function trainedAdmiral(model: AdmiralModel, rng: Rng): Admiral {
  let buyer = emptyMemory('buyer');
  let commander = emptyMemory('commander');
  // In the training each decision is asked for just before the game goes on:
  // the buyer has not seen the last round judged yet, and the commander not
  // the movement of this moment. Both get here what they know from there.
  let record: LemnetState['record'] = {};
  let track: LemnetState['watch']['track'] = [];
  return {
    trained: true,
    buy(world, state, round) {
      const { config, player } = world;
      const { hull, shield } = config.endless;
      const pool = player.health;
      const strength = pool === null ? ([0, 0] as const) : ([pool.shieldMax / shield.max, pool.hullMax / hull.max] as const);
      const basket = newBasket(config, round);
      const seen = { ...state, record };
      let complete = false;
      while (!complete) {
        const view = viewForBuyer(config, seen, round, basket, strength);
        const answer = model.buyer(view, buyer);
        buyer = answer.memory;
        complete = choose(config, basket, draw(rng, basket.strategy === null ? answer.strategy : answer.buy, view.mask));
      }
      record = state.record;
      return purchaseOf(basket);
    },
    command(world, state) {
      const view = viewForCommander(world, { ...state, watch: { ...state.watch, track } });
      track = [...state.watch.track];
      const answer = model.commander(view, commander);
      commander = answer.memory;
      const units = answer.units.map((unit, i) => choiceOf(rng, unit, view.attack_mask[i] ?? [1]));
      return ordersOf(world, units, says(rng, answer.reserve));
    },
  };
}
