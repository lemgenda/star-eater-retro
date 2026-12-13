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
import type { Action, KeyPair } from '../persistence/settings.ts';
import type { GameEvents } from '../world/events.ts';
import type { World } from '../world/types.ts';
import { t } from './i18n.ts';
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

const keyOf = (pair: KeyPair): string => keyName(pair[0] === '' ? pair[1] : pair[0]);

const REWARD_TEXT: Readonly<Record<RewardId, StringKey>> = {
  radar: 'notice.reward.radar',
  shield: 'notice.reward.shield',
  ionPulse: 'notice.reward.ionPulse',
  extendedPower: 'notice.reward.extendedPower',
  endless: 'notice.reward.endless',
  ammoStorage: 'notice.reward.ammoStorage',
  energyStorage: 'notice.reward.energyStorage',
};

/** Campaign weapon upgrades; in Endless these pickups raise components instead. */
type Upgrade = Extract<CollectableKind, 'ammoStorage' | 'batteryBank'>;

const UPGRADE_TITLE: Readonly<Record<Upgrade, StringKey>> = {
  ammoStorage: 'notice.upgrade.ammoStorage',
  batteryBank: 'notice.upgrade.batteryBank',
};

const COMPONENT_NAME: Readonly<Record<ComponentId, StringKey>> = {
  structuralIntegrity: 'component.structuralIntegrity',
  armourPlating: 'component.armourPlating',
  shieldGenerators: 'component.shieldGenerators',
  maneuveringThrusters: 'component.maneuveringThrusters',
  ammoMagazine: 'component.ammoMagazine',
  energyCell: 'component.energyCell',
  alienLaser: 'component.alienLaser',
};

/** An Endless component rose a level (spec 20.3). */
export function componentCard(id: ComponentId, level: number, levels: number): NoticeCard {
  return { title: t('notice.component', { name: t(COMPONENT_NAME[id]), level, levels }), text: t('notice.component.text') };
}

/** A component pickup arrived after its component was full: it had no effect. */
export const refusedCard = (id: ComponentId): NoticeCard => ({
  title: t('notice.refused', { name: t(COMPONENT_NAME[id]) }),
  text: t('notice.refused.text'),
});

const isUpgrade = (kind: CollectableKind): kind is Upgrade => kind in UPGRADE_TITLE;

/** The value an upgrade pickup has just raised. */
function upgradeValue(world: World, kind: Upgrade): number {
  const a = world.run.arsenal;
  switch (kind) {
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

export function upgradeCard(world: World, kind: Upgrade, kept: boolean): NoticeCard {
  return { title: t(UPGRADE_TITLE[kind], { value: upgradeValue(world, kind) }), text: t(kept ? 'notice.kept' : 'notice.notKept') };
}

export function connectRunNotices(events: EventBus<GameEvents>, world: World, o: RunNoticeOptions): () => void {
  const offs = [
    events.on('powerup:unlocked', (e) => {
      const card = rewardCard(world, e.id, o.keys());
      o.show(card);
      o.say(card.text);
    }),
    events.on('weapon:unlocked', () => {
      const card = blasterCard(world, o.keys());
      o.show(card);
      o.say(card.text);
    }),
    events.on('collectable:collected', (e) => {
      if (world.run.mode !== 'campaign' || !isUpgrade(e.kind)) return;
      const card = upgradeCard(world, e.kind, o.kept());
      o.show(card);
      o.say(`${card.title}. ${card.text}`);
    }),
    events.on('component:raised', (e) => {
      const card = componentCard(e.id, e.level, e.levels);
      o.show(card);
      o.say(`${card.title}. ${card.text}`);
    }),
    events.on('pickup:refused', (e) => {
      const card = refusedCard(e.id);
      o.show(card);
      o.say(`${card.title}. ${card.text}`);
    }),
  ];
  return () => {
    for (const off of offs) off();
  };
}
