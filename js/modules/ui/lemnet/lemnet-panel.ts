/**
 * The Admiral of LemNet on the screen (owner, 2026-12-29): a card with its
 * strategy and fleet before every round, a card with the result after it, the
 * fleet that is left during the fight, and a message when it fights in another
 * way. Everything follows the world of the frame, so it stands still while the
 * game is paused. The cards and messages are decoration (aria-hidden): the
 * announcer speaks the same words.
 */
import type { LemnetState } from '../../lemnet/lemnet-state.ts';
import { roundBudget } from '../../lemnet/prices.ts';
import type { TacticId } from '../../lemnet/tactics.ts';
import type { SpriteCache } from '../../render/sprite-cache.ts';
import type { World } from '../../world/types.ts';
import { byId, make, setText } from '../dom.ts';
import { getLocale, t } from '../i18n.ts';
import { formatNumber } from '../numbers.ts';
import { RETRO_ICONS } from '../retro-icons.ts';
import { fleetUnits, unitsBought, unitsLeft, type FleetUnit } from './fleet-units.ts';
import { budgetText, resultLines } from './lemnet-words.ts';

/** Seconds of play a message stays. */
const MESSAGE_SECONDS = 5;
/** Up to so many units have a picture each; a larger fleet shows one for every kind. */
const SINGLE_PICTURES = 10;
const PICTURE = 96;
const RETRO_PICTURE = 28;
const RETRO_FACE = '#ffd700';

type Moment = 'before' | 'fight' | 'after' | 'none';

function momentOf(world: World): Moment {
  switch (world.flow.phase) {
    case 'intro':
    case 'bossIntro':
      return 'before';
    case 'active':
    case 'bossFight':
      return 'fight';
    case 'clear':
    case 'bossDefeat':
      return 'after';
    case 'gameOver':
    case 'victory':
      return 'none';
  }
}

export interface LemnetPanelOptions {
  readonly sprites: Pick<SpriteCache, 'get' | 'pixels' | 'style'>;
  readonly say: (message: string) => void;
}

/** A unit of the fleet and where it is drawn. */
interface Shown {
  readonly node: HTMLElement;
  readonly canvas: HTMLCanvasElement;
  readonly number: HTMLElement | null;
  /** Which of the units of its kind this is, from 0. */
  readonly place: number;
  drawn: HTMLCanvasElement | null;
}

export class LemnetPanel {
  readonly #o: LemnetPanelOptions;
  readonly #card = byId('lemnet-card', HTMLElement);
  readonly #fleet = byId('lemnet-fleet', HTMLElement);
  readonly #message = byId('lemnet-message', HTMLElement);
  readonly #count = make('output', undefined, 'lemnet-count');
  readonly #countdown = make('p', undefined, 'lemnet-small');
  #world: World | null = null;
  /** What the card and the fleet were built for. */
  #built = '';
  #shown = new Map<string, Shown[]>();
  #said = '';
  #tactic: TacticId | null = null;
  #waiting = 0;
  #until = 0;

  constructor(options: LemnetPanelOptions) {
    this.#o = options;
    this.#count.setAttribute('aria-live', 'off');
    // `say` reads out what stands on them.
    for (const seen of [this.#card, this.#message]) seen.setAttribute('aria-hidden', 'true');
  }

  /** Once a frame. */
  update(world: World | null): void {
    const state = world?.run.lemnet ?? null;
    if (world === null || state === null) {
      if (this.#world !== null) this.#clear();
      return;
    }
    if (world !== this.#world) this.#clear();
    this.#world = world;
    const moment = momentOf(world);
    const units = fleetUnits(world, state);
    const built = [state.round, moment, this.#o.sprites.style, getLocale()].join(' ');
    if (built !== this.#built) {
      this.#built = built;
      this.#build(world, state, moment, units);
    }
    if (moment === 'before' || moment === 'fight') this.#showUnits(units);
    if (moment === 'after') setText(this.#countdown, t('lemnet.next', { round: state.round + 1, seconds: Math.max(1, Math.ceil(world.flow.timer)) }));
    this.#follow(world, state, moment);
  }

  #clear(): void {
    this.#world = null;
    this.#built = '';
    this.#said = '';
    this.#tactic = null;
    this.#waiting = 0;
    this.#until = 0;
    for (const node of [this.#card, this.#fleet, this.#message]) {
      node.hidden = true;
      node.replaceChildren();
    }
    this.#shown.clear();
  }

  #build(world: World, state: LemnetState, moment: Moment, units: readonly FleetUnit[]): void {
    this.#card.hidden = moment !== 'before' && moment !== 'after';
    this.#fleet.hidden = moment !== 'fight';
    this.#shown = new Map();
    if (moment === 'before') this.#before(world, state, units);
    if (moment === 'after') this.#after(world, state);
    if (moment === 'fight') {
      this.#fleet.replaceChildren(make('span', t('lemnet.fleet'), 'lemnet-small'), ...this.#pictures(units, unitsBought(units) > SINGLE_PICTURES), this.#count);
    }
  }

  #before(world: World, state: LemnetState, units: readonly FleetUnit[]): void {
    const { strategy, round } = state;
    if (strategy === null) return;
    const [name, text] = [t(`lemnet.strategy.${strategy}`), t(`lemnet.strategy.${strategy}.text`)];
    const row = make('div', undefined, 'lemnet-units');
    row.append(...this.#pictures(units, true));
    const meter = make('div', undefined, 'lemnet-budget');
    meter.style.setProperty('--share', String(roundBudget(world.config, round) / world.config.lemnet.budget.most));
    this.#card.dataset['moment'] = 'before';
    this.#card.replaceChildren(
      this.#face(), make('p', t('lemnet.strategy'), 'lemnet-small'), make('p', name, 'lemnet-title'), make('p', text, 'lemnet-line'),
      row, meter, make('p', budgetText(world, round), 'lemnet-small'),
    );
    const fleet = units.map((unit) => `${formatNumber(unit.total)} ${unit.name}`).join(', ');
    this.#say(`${t('lemnet.round', { round })}. ${name}. ${text} ${t('lemnet.fleet')}: ${fleet}.`);
  }

  #after(world: World, state: LemnetState): void {
    const lines = resultLines(world, state);
    const list = make('dl', undefined, 'lemnet-result');
    list.append(...lines.map(({ label, value }) => {
      const line = make('div');
      line.append(make('dt', label), make('dd', value));
      return line;
    }));
    this.#card.dataset['moment'] = 'after';
    this.#card.replaceChildren(make('p', t('lemnet.round', { round: state.round }), 'lemnet-small'), make('p', t('lemnet.destroyed'), 'lemnet-title'), list, this.#countdown);
    this.#say(`${t('lemnet.destroyed')}. ${lines.map(({ label, value }) => `${label}: ${value}`).join('. ')}.`);
  }

  /** The head of the Admiral: an image of the style (css/components/lemnet.css), or pixels. */
  #face(): HTMLElement {
    const face = make('span', undefined, 'lemnet-face');
    const { sprites } = this.#o;
    const pixels = sprites.style === 'retro' ? sprites.pixels(RETRO_ICONS.lemnet, RETRO_FACE) : null;
    if (pixels === null) return face;
    const canvas = make('canvas');
    canvas.width = pixels.width;
    canvas.height = pixels.height;
    canvas.getContext('2d')?.drawImage(pixels, 0, 0);
    face.append(canvas);
    return face;
  }

  #pictures(units: readonly FleetUnit[], grouped: boolean): HTMLElement[] {
    return units.flatMap((unit) => {
      const shown = Array.from({ length: grouped ? 1 : unit.total }, (_, place): Shown => {
        const node = make('span', undefined, 'lemnet-unit');
        const canvas = make('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        const number = grouped ? make('b') : null;
        node.append(canvas, ...(number === null ? [] : [number]));
        return { node, canvas, number, place, drawn: null };
      });
      this.#shown.set(unit.name, [...(this.#shown.get(unit.name) ?? []), ...shown]);
      return shown.map(({ node }) => node);
    });
  }

  #showUnits(units: readonly FleetUnit[]): void {
    const taken = new Map<string, number>();
    for (const unit of units) {
      // Two mini bosses of the same kind share their name, not their picture.
      const all = this.#shown.get(unit.name) ?? [];
      const from = taken.get(unit.name) ?? 0;
      const mine = all.slice(from, from + (all[0]?.number === null ? unit.total : 1));
      taken.set(unit.name, from + mine.length);
      for (const shown of mine) {
        const gone = shown.number === null ? shown.place >= unit.left : unit.left === 0;
        if (shown.node.dataset['gone'] !== String(gone)) shown.node.dataset['gone'] = String(gone);
        if (shown.number !== null) setText(shown.number, `${formatNumber(unit.left)}x`);
        this.#draw(shown, unit);
      }
    }
    setText(this.#count, `${formatNumber(unitsLeft(units))} / ${formatNumber(unitsBought(units))}`);
  }

  /** Futuristic pictures arrive later, so a frame without one tries again. */
  #draw(shown: Shown, unit: FleetUnit): void {
    const retro = this.#o.sprites.style === 'retro';
    const size = retro ? RETRO_PICTURE : PICTURE;
    const sprite = this.#o.sprites.get(unit.sprite, unit.color, size);
    if (sprite === null || sprite === shown.drawn) return;
    shown.canvas.width = size;
    shown.canvas.height = size;
    const ctx = shown.canvas.getContext('2d');
    if (ctx === null) return;
    ctx.imageSmoothingEnabled = !retro;
    ctx.drawImage(sprite, 0, 0, size, size);
    shown.drawn = sprite;
  }

  /** A message when the Admiral fights in another way or sends the ships it held back. */
  #follow(world: World, state: LemnetState, moment: Moment): void {
    const waiting = state.reserve.length;
    if (moment !== 'fight') {
      this.#message.hidden = true;
      this.#tactic = null;
      this.#waiting = waiting;
      return;
    }
    const called = waiting < this.#waiting;
    this.#waiting = waiting;
    if (called || (state.tactic !== null && state.tactic !== this.#tactic)) {
      const text = called ? t('lemnet.reserve') : t(`lemnet.tactic.${state.tactic ?? 'free'}`);
      this.#tactic = state.tactic;
      const words = make('div');
      words.append(make('p', state.strategy === null ? '' : t(`lemnet.strategy.${state.strategy}`), 'lemnet-small'), make('p', text));
      this.#message.replaceChildren(this.#face(), words);
      this.#until = world.time + MESSAGE_SECONDS;
      this.#say(text);
    }
    this.#message.hidden = world.time >= this.#until;
  }

  /** Building the same card again, in another style, says nothing new. */
  #say(message: string): void {
    if (message === this.#said) return;
    this.#said = message;
    this.#o.say(message);
  }
}
