/** What each sound of the game stands for, for the listening page (English only, like all staff tools). */
import { LOOP_IDS, SOUND_IDS, STRIKE_IDS, type LoopId, type SoundId } from '../js/modules/config/schemas.ts';
import type { PartId } from './menu/menu-pages.ts';

type NamedSound = Exclude<SoundId, `attack.${string}` | `strike.${string}`>;

const LOOPS: Readonly<Record<LoopId, string>> = {
  engine: 'Rear engine',
  brake: 'Front engine, slowing down',
  shield: 'Hum of the Shield',
  beam: 'Nose Beam firing',
  alarm: 'Hull alarm, below 30 % (Survival)',
};

const GROUPS: Readonly<Partial<Record<PartId<'sounds'>, Readonly<Partial<Record<NamedSound, string>>>>>> = {
  weapons: {
    'player-blaster': 'StarBlaster shot',
    'player-beam': 'Nose Beam starts',
    'beam-locked': 'Nose Beam overheats',
    'shot-hit': 'Your shot hits',
    'player-hit': 'Ship is hit',
    'player-burn': 'Beam or cloud burns the ship',
    'player-die': 'Ship explodes',
  },
  powers: {
    'power-up-shield': 'Shield on',
    'shield-block': 'Shield is hit',
    'shield-down': 'Shield runs out',
    'power-up-ion-pulse': 'Ion Pulse',
    'power-up-radar': 'Radar',
    'power-up-ready': 'Power is ready again',
    'star-power-end': 'Star Power runs out',
  },
  items: {
    'player-collect-star': 'Gold Star',
    'collectable-freeze': 'Green Star',
    'player-powerup': 'Blue Star',
    'collectable-purple': 'Purple Star',
    'collectable-life': 'Red Rocket (life)',
    'collectable-bomb': 'Azure Bomb',
    'ammo-pickup': 'Bullets',
    'energy-pickup': 'Energy',
    'part-pickup': 'Ship part',
    'part-raised': 'Part rises one level',
    'capacity-up': 'More room for bullets or energy',
    'token-pickup': 'Token',
    'weapon-unlocked': 'New weapon',
    'scrap-pickup': 'Scrap',
    'combo-up': 'Combo of 5, 10, 15...',
    'collectable-rare': 'Rare item appears',
    'collectable-expire': 'Item disappears',
    'collectable-refused': 'Item not needed',
  },
  enemies: {
    'enemy-spawn': 'Enemy arrives',
    'enemy-ram': 'Ram attack',
    'enemy-shoot': 'Shot',
    'enemy-laser': 'Beam loads',
    'enemy-die': 'Small explosion',
    'enemy-die-big': 'Medium explosion (destroyer)',
    'enemy-frozen': 'Enemies freeze',
  },
  bosses: {
    'boss-intro': 'Boss arrives',
    'boss-hit': 'Boss is hit',
    'boss-phase': 'Next phase',
    'boss-critical': 'Last stand',
    'boss-vulnerable': 'Boss is vulnerable',
    'boss-explode': 'Large explosion (boss)',
  },
  run: {
    'wave-start': 'Wave starts',
    'wave-cleared': 'Wave is beaten',
    'perk-offer': 'Perks to choose from',
    'perk-chosen': 'Perk chosen',
    'ui-level-up': 'Level done',
    'ui-unlock': 'Reward unlocked',
    'ui-checkpoint': 'Checkpoint',
    'mastery-badge': 'Mastery badge',
    'ui-game-over': 'Game over',
  },
  buttons: {
    'ui-click': 'Button',
    'ui-metal-click': 'Button in the hangar',
    'ui-hover': 'Mouse over a button',
    'ui-tab': 'Page of a window',
    'ui-switch': 'Switch or list',
    'ui-slide': 'Slider',
    'ui-open': 'Window opens',
    'ui-close': 'Window closes',
  },
};

/** `meteorSpread` as "Meteor spread". */
const words = (id: string): string => {
  const text = id.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const STRIKES: Readonly<Record<(typeof STRIKE_IDS)[number], string>> = {
  orbital: 'Orbital strike hits',
  sweep: 'Reaper sweep moves',
  laserLane: 'Laser grid fires',
  toxicCloud: 'Toxic cloud spreads',
  acidDrop: 'Acid drop lands',
  tentacle: 'Tentacle strikes',
  voidBlast: 'Void blast goes off',
  blackHole: 'Black hole pulls',
  enemy: 'Beam of an enemy fires',
  rotLaser: 'Rotating lasers fire',
  cosmicRay: 'Cosmic ray fires',
  bigMeteor: 'Big meteor bursts',
};

export interface SoundEntry {
  readonly id: SoundId | LoopId;
  readonly name: string;
}

export const isLoop = (id: SoundId | LoopId): id is LoopId => LOOP_IDS.some((loop) => loop === id);

/** Every sound of the game once, under the part of the page that offers it. */
export function soundGroups(): { part: string; sounds: SoundEntry[] }[] {
  const attacks = SOUND_IDS.filter((id) => id.startsWith('attack.')).map((id) => ({ id, name: words(id.slice('attack.'.length)) }));
  return [
    { part: 'loops', sounds: LOOP_IDS.map((id) => ({ id, name: LOOPS[id] })) },
    ...Object.entries(GROUPS).map(([part, names]) => ({ part, sounds: SOUND_IDS.flatMap((id) => {
      const name = Object.entries(names).find(([key]) => key === id)?.[1];
      return name === undefined ? [] : [{ id, name }];
    }) })),
    { part: 'warnings', sounds: attacks },
    { part: 'strikes', sounds: STRIKE_IDS.map((id) => ({ id: `strike.${id}` as const, name: STRIKES[id] })) },
  ];
}
