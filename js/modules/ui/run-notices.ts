/**
 * Which notice cards a run shows (project audit, UX plans 6.1 and 6.2):
 * a reward card when a boss unlocks a power (its key or touch button and
 * one line of use), a StarBlaster card when the gun is collected, and an
 * upgrade card when a pickup grows the ship for good. Each card is also
 * spoken; the announcer already names the unlock, so a reward card
 * speaks only its line of use.
 */
import type { EventBus } from '../core/event-bus.ts';
import type { ComponentId } from '../config/endless-schema.ts';
import type { CollectableKind, RewardId } from '../config/schemas.ts';
import { componentOf } from '../endless/components.ts';
import type { Action, KeyPair } from '../persistence/settings.ts';
import type { GameEvents } from '../world/events.ts';
import type { Mission, World } from '../world/types.ts';
import { enemyName } from './enemy-name.ts';
import { t } from './i18n.ts';
import { rewardList } from './mini-boss-words.ts';
import type { NoticeCard } from './notice.ts';
import type { StringKey } from './strings-en.ts';

export interface RunNoticeOptions {
  readonly show: (card: NoticeCard) => void;
  readonly say: (message: string) => void;
  /** The player's key bindings, read when a card is built. */
  readonly keys: () => Readonly<Record<Action, KeyPair>>;
  /** Whether this run feeds the hangar (false for practice runs). */
  readonly kept: () => boolean;
}

const SYMBOLS: Readonly<Record<string, string>> = {
  Slash: '/',
  Period: '.',
  Comma: ',',
  Quote: "'",
  Semicolon: ';',
  Minus: '-',
  Equal: '=',
  ControlRight: 'Right Ctrl',
  ControlLeft: 'Ctrl',
  ShiftRight: 'Right Shift',
  ShiftLeft: 'Shift',
};

/** A key code as a player reads it: `KeyQ` is Q, `Digit1` is 1. */
export function keyName(code: string): string {
  const symbol = SYMBOLS[code];
  if (symbol !== undefined) return symbol;
  return code.replace(/^(?:Key|Digit|Numpad)/, '').replace(/^Arrow/, '');
}

/** The first key of a binding as a player reads it. */
export const keyOf = (pair: KeyPair): string => keyName(pair[0] === '' ? pair[1] : pair[0]);

const REWARD_TEXT: Readonly<Record<RewardId, StringKey>> = {
  radar: 'notice.reward.radar',
  shield: 'notice.reward.shield',
  ionPulse: 'notice.reward.ionPulse',
  extendedPower: 'notice.reward.extendedPower',
  endless: 'notice.reward.endless',
  ammoStorage: 'notice.reward.ammoStorage',
  energyStorage: 'notice.reward.energyStorage',
};

type Upgrade = Extract<CollectableKind, 'hullPlate' | 'shieldUpgrade' | 'ammoStorage' | 'batteryBank'>;

const UPGRADE_TITLE: Readonly<Record<Upgrade, StringKey>> = {
  hullPlate: 'notice.upgrade.hullPlate',
  shieldUpgrade: 'notice.upgrade.shieldUpgrade',
  ammoStorage: 'notice.upgrade.ammoStorage',
  batteryBank: 'notice.upgrade.batteryBank',
};

const isUpgrade = (kind: CollectableKind): kind is Upgrade => kind in UPGRADE_TITLE;

/** The value an upgrade pickup has just raised. */
function upgradeValue(world: World, kind: Upgrade): number {
  const a = world.run.arsenal;
  const pool = world.player.health;
  switch (kind) {
    case 'hullPlate':
      return Math.round(pool?.hullMax ?? 0);
    case 'shieldUpgrade':
      return Math.round(pool?.shieldMax ?? 0);
    case 'ammoStorage':
      return a.capacity;
    case 'batteryBank':
      return a.energyCapacity;
  }
}

export function rewardCard(world: World, id: RewardId, keys: Readonly<Record<Action, KeyPair>>): NoticeCard {
  const a = world.run.arsenal;
  return {
    title: t('announce.unlocked', { power: t(`reward.${id}`) }),
    text: t(REWARD_TEXT[id], { shield: keyOf(keys.shield), ion: keyOf(keys.ion), bullets: a.capacity, energy: a.energyCapacity }),
  };
}

export function blasterCard(world: World, keys: Readonly<Record<Action, KeyPair>>): NoticeCard {
  return {
    title: t('announce.unlocked', { power: t('reward.starBlaster') }),
    text: t('notice.starBlaster', { bullets: world.run.arsenal.bullets, key: keyOf(keys.fire) }),
  };
}

/** The Alien Laser was picked up: the Nose Beam can fire (spec 20.5). */
function beamCard(keys: Readonly<Record<Action, KeyPair>>): NoticeCard {
  return { title: t('announce.unlocked', { power: t('reward.noseBeam') }), text: t('notice.noseBeam', { key: keyOf(keys.beam) }) };
}

export function upgradeCard(world: World, kind: Upgrade, kept: boolean): NoticeCard {
  return { title: t(UPGRADE_TITLE[kind], { value: upgradeValue(world, kind) }), text: t(kept ? 'notice.kept' : 'notice.notKept') };
}

/** A component rose a level: its name, level, and new value; thrusters show their cut in percent. */
function componentCard(world: World, id: ComponentId, level: number, value: number, kept: boolean): NoticeCard {
  const shown = id === 'maneuveringThrusters' ? Math.round(value * 100) : Math.round(value * 10) / 10;
  return {
    title: t('notice.component', { component: t(`component.${id}`), level, steps: world.config.endless.components[id].steps }),
    text: `${t(`notice.component.${id}`, { value: shown })} ${t(kept ? 'notice.kept' : 'notice.notKept')}`,
  };
}

/** What an Endless level asks for; a boss level has its own scene instead. */
export function missionCard(mission: Mission): NoticeCard | null {
  switch (mission.id) {
    case 'killAll':
      return { title: t('mission.killAll'), text: t('mission.killAll.goal', { goal: mission.goal }) };
    case 'hunt':
      return { title: t('mission.hunt'), text: t('mission.hunt.goal', { goal: mission.goal, target: enemyName(mission.target) }) };
    case 'survive':
      return { title: t('mission.survive'), text: t('mission.survive.goal', { goal: mission.goal }) };
    case 'waves':
      return { title: t('mission.waves'), text: t('mission.waves.goal', { goal: mission.goal, size: mission.size }) };
    case 'bosses':
      return null;
  }
}

/** In Endless Mode a component pickup is announced by `component:raised`, not as an upgrade. */
const isComponentPickup = (world: World, kind: CollectableKind): boolean =>
  world.run.mode === 'endless' && componentOf(world.config.endless, kind) !== undefined;

export function connectRunNotices(events: EventBus<GameEvents>, world: World, o: RunNoticeOptions): () => void {
  const tell = (card: NoticeCard): void => {
    o.show(card);
    o.say(`${card.title}. ${card.text}`);
  };
  const offs = [
    events.on('level:started', (e) => {
      const card = e.mission === null ? null : missionCard(e.mission);
      if (card !== null) tell(card);
    }),
    events.on('wave:cleared', (e) => {
      tell({ title: t('mission.waveCleared', { wave: e.wave, goal: e.goal }), text: t('mission.recharge', { seconds: e.seconds }) });
    }),
    events.on('wave:started', (e) => {
      o.say(t('mission.wave', { wave: e.wave }));
    }),
    events.on('reinforcements:called', (e) => {
      tell({ title: t('mission.reinforcements'), text: t('mission.reinforcements.text', { count: e.count }) });
    }),
    events.on('powerup:unlocked', (e) => {
      const card = rewardCard(world, e.id, o.keys());
      o.show(card);
      o.say(card.text);
    }),
    events.on('headStart:given', (e) => {
      const text = [rewardList(e.rewards), ...e.rewards.map((r) => (r.kind === 'trial' ? rewardCard(world, r.power, o.keys()).text : ''))];
      tell({ title: t('miniBoss.reward'), text: text.filter((line) => line !== '').join('. ') });
    }),
    events.on('weapon:unlocked', (e) => {
      const card = e.weapon === 'starBlaster' ? blasterCard(world, o.keys()) : beamCard(o.keys());
      o.show(card);
      o.say(card.text);
    }),
    events.on('collectable:collected', (e) => {
      if (!isUpgrade(e.kind) || isComponentPickup(world, e.kind)) return;
      tell(upgradeCard(world, e.kind, o.kept()));
    }),
    events.on('wingmen:arrived', (e) => {
      tell({ title: t(`item.${e.role}Support`), text: t(`item.${e.role}Support.text`) });
    }),
    events.on('wingman:destroyed', () => {
      o.say(t('announce.wingmanLost'));
    }),
    events.on('wingmen:left', () => {
      o.say(t('announce.wingmenLeft'));
    }),
    events.on('player:hit', (e) => {
      if (world.run.santa === null || e.livesLeft === 0) return;
      // The announcer has said that the life is lost.
      o.show({ title: t('announce.lifeLost', { lives: e.livesLeft }), text: t('santa.lifeLost') });
      o.say(t('santa.lifeLost'));
    }),
    events.on('collectable:collected', (e) => {
      if (e.kind === 'present') o.say(t('santa.presentFound', { count: world.run.score }));
    }),
    events.on('nickToken:collected', () => {
      tell({ title: t('santa.nickToken'), text: t('santa.nickTokenText') });
    }),
    events.on('token:collected', (e) => {
      // The announcer has named the token.
      if (e.kind === 'pilot') o.show({ title: t('announce.pilotToken'), text: t('notice.pilotToken') });
    }),
    events.on('component:raised', (e) => {
      tell(componentCard(world, e.id, e.level, e.value, o.kept()));
    }),
    events.on('collectable:refused', (e) => {
      const part = componentOf(world.config.endless, e.kind);
      if (part !== undefined) o.say(t('notice.refused', { component: t(`component.${part}`) }));
    }),
  ];
  return () => {
    for (const off of offs) off();
  };
}
