/** HUD binding: labelled text values updated from world state. */
import type { BossId } from '../config/schemas.ts';
import { sectorQuota, sectorTimeLeft } from '../endless/sector-flow.ts';
import { nextMiniBossLevel } from '../progression/level-planner.ts';
import { hasNoseBeam } from '../weapons/nose-beam.ts';
import { beamStats } from '../weapons/weapon-stats.ts';
import type { PowerState, World } from '../world/types.ts';
import { byId, setText } from './dom.ts';
import { t } from './i18n.ts';
import { powerCharge } from './power-gauge.ts';
import type { StringKey } from './strings-en.ts';

interface PowerView {
  readonly item: HTMLElement;
  readonly status: HTMLElement | null;
  /** The bare number in the middle of a star's gauge. */
  readonly seconds: HTMLElement | null;
}

function powerView(id: string): PowerView {
  const item = byId(id, HTMLElement);
  return { item, status: item.querySelector<HTMLElement>('.power-status'), seconds: item.querySelector<HTMLElement>('.power-seconds') };
}

interface PoolView {
  readonly item: HTMLElement;
  readonly meter: HTMLMeterElement;
  readonly text: HTMLOutputElement;
}

function poolView(id: string): PoolView {
  return { item: byId(`${id}-item`, HTMLElement), meter: byId(`${id}-meter`, HTMLMeterElement), text: byId(id, HTMLOutputElement) };
}

/** Whole numbers for both ends: mastery grows a pool's maximum by fractions, and a raw one overflows a phone's HUD. */
function showPool(view: PoolView, value: number, max: number): void {
  const shown = Math.ceil(value);
  const limit = Math.ceil(max);
  if (view.meter.max !== limit) view.meter.max = limit;
  if (view.meter.value !== shown) view.meter.value = shown;
  setText(view.text, `${shown} / ${limit}`);
}

/** Slots of the Gold Star counter image; a sector quota is shown as its share of them. */
const STAR_SLOTS = 10;

/** The live count behind a slotted counter image (css/components/hud-futuristic.css). */
function showPips(item: HTMLElement, count: number): void {
  const pips = String(Math.max(0, Math.floor(count)));
  if (item.style.getPropertyValue('--pips') !== pips) item.style.setProperty('--pips', pips);
}

/** The share of a round gauge that is lit (css/components/hud-futuristic.css). */
function showCharge(item: HTMLElement, charge: number): void {
  const shown = charge.toFixed(2);
  if (item.style.getPropertyValue('--charge') !== shown) item.style.setProperty('--charge', shown);
}

interface BeamView {
  readonly status: string;
  readonly text: string;
  /** 0 to 1: the share of the sweep used, or of the wait still left. */
  readonly heat: number;
}

function beamView(world: World): BeamView {
  const beam = world.run.arsenal.beam;
  const stats = beamStats(world);
  const seconds = (s: number): number => Math.ceil(Math.max(0, s));
  switch (beam.status) {
    case 'ready':
      return { status: 'ready', text: t('power.ready'), heat: 0 };
    case 'firing':
      return {
        status: 'active',
        text: t('power.firing', { seconds: seconds(stats.duration - beam.timer) }),
        heat: Math.min(1, beam.timer / stats.duration),
      };
    case 'cooldown':
      return { status: 'cooldown', text: t('power.cooldown', { seconds: seconds(beam.timer) }), heat: Math.min(1, beam.timer / stats.cooldown) };
    case 'locked': {
      const total = stats.cooldown * world.config.arsenal.noseBeam.overheatLock;
      return { status: 'overheated', text: t('power.overheated', { seconds: seconds(beam.timer) }), heat: Math.min(1, beam.timer / total) };
    }
  }
}

export class Hud {
  readonly #row = byId('hud-row', HTMLElement);
  readonly #score = byId('hud-score', HTMLOutputElement);
  readonly #level = byId('hud-level', HTMLOutputElement);
  readonly #lives = byId('hud-lives', HTMLOutputElement);
  readonly #livesItem = byId('hud-lives-item', HTMLElement);
  readonly #shield = poolView('hud-shield');
  readonly #hull = poolView('hud-hull');
  readonly #stars = byId('hud-stars', HTMLOutputElement);
  readonly #starsItem = byId('hud-stars-item', HTMLElement);
  readonly #starsLabel = byId('hud-stars-label', HTMLElement);
  readonly #combo = byId('hud-combo', HTMLOutputElement);
  readonly #comboItem = byId('hud-combo-item', HTMLElement);
  readonly #comboGoal = byId('hud-combo-goal', HTMLElement);
  readonly #miniBoss = byId('hud-miniboss', HTMLOutputElement);
  readonly #miniBossItem = byId('hud-miniboss-item', HTMLElement);
  readonly #ammo = byId('hud-ammo', HTMLOutputElement);
  readonly #ammoItem = byId('hud-ammo-item', HTMLElement);
  readonly #energy = poolView('hud-energy');
  readonly #heat = byId('hud-heat', HTMLMeterElement);
  readonly #beamButton = byId('touch-beam', HTMLButtonElement);
  readonly #fireButton = byId('touch-fire', HTMLButtonElement);
  readonly #bossWrap = byId('boss-bar-wrap', HTMLElement);
  readonly #bossBar = byId('boss-bar', HTMLProgressElement);
  readonly #bossName = byId('boss-name', HTMLLabelElement);
  readonly #bossText = byId('boss-hp-text', HTMLElement);
  readonly #powers = {
    freeze: powerView('power-freeze'),
    starPower: powerView('power-starPower'),
    radar: powerView('power-radar'),
    shield: powerView('power-shield'),
    ionPulse: powerView('power-ionPulse'),
    noseBeam: powerView('power-noseBeam'),
    endless: powerView('power-endless'),
  };
  #bossId: BossId | null = null;

  update(world: World): void {
    const run = world.run;
    if (this.#row.dataset['mode'] !== run.mode) this.#row.dataset['mode'] = run.mode;
    setText(this.#score, run.score.toString());
    setText(this.#level, run.level.toString());
    setText(this.#lives, world.player.lives.toString());
    this.#survival(world);
    this.#comboItem.hidden = run.combo < 2;
    this.#arsenal(world);
    setText(this.#combo, run.combo.toString());
    this.#purpleGoal(world);
    this.#nextMiniBoss(world);
    this.#power(this.#powers.shield, world.powers.shield);
    this.#power(this.#powers.ionPulse, world.powers.ionPulse);
    showCharge(this.#powers.shield.item, powerCharge(world, 'shield'));
    showCharge(this.#powers.ionPulse.item, powerCharge(world, 'ionPulse'));
    this.#setStatus(this.#powers.radar, run.unlocks.has('radar') ? 'passive' : 'locked', t(run.unlocks.has('radar') ? 'power.passive' : 'power.locked'));
    const rules = world.config.rules.powerups;
    this.#countdown(this.#powers.freeze, Math.max(world.freeze, world.bossSlow), rules.freeze.duration);
    this.#countdown(this.#powers.starPower, world.player.starPower, rules.starPower.duration);
    this.#powers.endless.item.hidden = !run.unlocks.has('endless');
    this.#boss(world);
  }

  /** Campaign: lives and Gold Stars. Endless: shield, hull and the sector quota. */
  #survival(world: World): void {
    const run = world.run;
    const pool = world.player.health;
    this.#livesItem.hidden = pool !== null;
    // One life left: the counter pulses (the Reduce motion setting keeps it still, in a warning colour).
    const warn = pool === null && world.player.lives === 1 ? 'true' : 'false';
    if (this.#livesItem.dataset['warn'] !== warn) this.#livesItem.dataset['warn'] = warn;
    showPips(this.#livesItem, world.player.lives);
    this.#shield.item.hidden = pool === null;
    this.#hull.item.hidden = pool === null;
    const label = t(pool === null ? 'hud.stars' : 'hud.quota');
    setText(this.#starsLabel, label);
    if (pool !== null) {
      showPool(this.#shield, pool.shield, pool.shieldMax);
      showPool(this.#hull, pool.hull, pool.hullMax);
    }
    const target = pool === null ? world.config.rules.levelFlow.goal : sectorQuota(world);
    showPips(this.#starsItem, run.plan.kind === 'normal' ? Math.min(1, run.progress / target) * STAR_SLOTS : 0);
    if (run.plan.kind !== 'normal') {
      setText(this.#stars, '-');
    } else if (pool !== null) {
      const values = { kills: Math.min(run.progress, sectorQuota(world)), quota: sectorQuota(world), seconds: Math.ceil(sectorTimeLeft(world)) };
      setText(this.#stars, t('hud.quotaValue', values));
    } else {
      const goal = world.config.rules.levelFlow.goal;
      setText(this.#stars, `${Math.min(run.progress, goal)} / ${goal}`);
    }
  }

  /** Campaign, from the Purple Star level: the combo's progress to the next Purple Star. */
  #purpleGoal(world: World): void {
    const run = world.run;
    const c = world.config.rules.collectables.purple;
    const shown = world.player.health === null && run.plan.kind === 'normal' && run.level >= c.fromLevel && run.purpleThisLevel < c.maxPerLevel;
    this.#comboGoal.hidden = !shown;
    if (shown) setText(this.#comboGoal, t('hud.comboGoal', { count: run.combo % c.combo, goal: c.combo }));
  }

  /** Endless Mode: the level of the next mini-boss and how many levels away it is. */
  #nextMiniBoss(world: World): void {
    const endless = world.run.mode === 'endless';
    this.#miniBossItem.hidden = !endless;
    if (!endless) return;
    const level = world.run.level;
    const next = nextMiniBossLevel(world.config, level);
    setText(this.#miniBoss, next === level ? t('hud.miniBossNow') : t('hud.miniBossValue', { level: next, count: next - level }));
  }

  /** Ammo counter once there is a magazine; the touch fire button once the gun is held. */
  #arsenal(world: World): void {
    const a = world.run.arsenal;
    this.#ammoItem.hidden = a.capacity === 0;
    if (a.capacity > 0) setText(this.#ammo, `${a.bullets} / ${a.capacity}`);
    if (this.#fireButton.hidden === a.blaster) this.#fireButton.hidden = !a.blaster;
    this.#noseBeam(world);
  }

  /** Energy cell once there is one; the Nose Beam's cycle and heat in Endless Mode. */
  #noseBeam(world: World): void {
    const a = world.run.arsenal;
    this.#energy.item.hidden = a.energyCapacity === 0;
    if (a.energyCapacity > 0) showPool(this.#energy, a.energy, a.energyCapacity);
    const armed = hasNoseBeam(world);
    this.#powers.noseBeam.item.hidden = !armed;
    if (this.#beamButton.hidden === armed) this.#beamButton.hidden = !armed;
    if (!armed) return;
    const view = beamView(world);
    this.#setStatus(this.#powers.noseBeam, view.status, view.text);
    const heat = Math.round(view.heat * 100) / 100;
    if (this.#heat.value !== heat) this.#heat.value = heat;
    showCharge(this.#powers.noseBeam.item, 1 - heat);
  }

  /** The effect of a star: shown only while it lasts, with the seconds left. */
  #countdown(view: PowerView, left: number, duration: number): void {
    view.item.hidden = left <= 0;
    if (left <= 0) return;
    const seconds = Math.ceil(left).toString();
    this.#setStatus(view, 'active', `${seconds} s`);
    if (view.seconds !== null) setText(view.seconds, seconds);
    showCharge(view.item, Math.min(1, left / duration));
  }

  #setStatus(view: PowerView, status: string, text: string): void {
    if (view.item.dataset['status'] !== status) view.item.dataset['status'] = status;
    if (view.status !== null) setText(view.status, text);
  }

  #power(view: PowerView, state: PowerState): void {
    const text =
      state.status === 'cooldown' ? t('power.cooldown', { seconds: Math.ceil(state.remaining) }) : t(`power.${state.status}` as StringKey);
    this.#setStatus(view, state.status, text);
  }

  #boss(world: World): void {
    const alive = world.bosses.filter((b) => !b.dead);
    const boss = alive[0];
    this.#bossWrap.hidden = boss === undefined;
    if (boss === undefined) {
      this.#bossId = null;
      return;
    }
    const hp = alive.reduce((s, b) => s + b.hp, 0);
    const max = alive.reduce((s, b) => s + b.maxHp, 0);
    if (this.#bossId !== boss.def.id) {
      this.#bossId = boss.def.id;
      setText(this.#bossName, alive.map((b) => t(`boss.${b.def.id}` as StringKey)).join(' + '));
    }
    const percent = Math.round((hp / max) * 100);
    if (this.#bossBar.value !== percent) this.#bossBar.value = percent;
    setText(this.#bossText, `${t('hud.boss')}: ${percent}%`);
    this.#bossWrap.dataset['vulnerable'] = alive.some((b) => b.vulnerable > 0) ? 'true' : 'false';
  }

  reset(): void {
    this.#bossWrap.hidden = true;
    this.#bossId = null;
  }
}
