/**
 * @vitest-environment jsdom
 *
 * Animation, atmosphere and audio (Stage 12): one audio event
 * map in which every sound keeps one meaning, the player's own events
 * sound like the player's, capped effects, and no full redraw every frame
 * while the arena is frozen.
 */
import { describe, expect, it } from 'vitest';
import { connectAudio } from '../../js/modules/audio/audio-director.ts';
import { SOUND_IDS, STRIKE_IDS, type SoundId } from '../../js/modules/config/schemas.ts';
import { EventBus } from '../../js/modules/core/event-bus.ts';
import { EFFECT_CAPS, Effects } from '../../js/modules/render/effects.ts';
import { FROZEN_REDRAW_MS, FrozenThrottle } from '../../js/modules/render/frozen-throttle.ts';
import type { GameEvents } from '../../js/modules/world/events.ts';
import { RecordingAudio } from '../helpers/dom-doubles.ts';

const at = { x: 0, y: 0 };

/** One emission of every event the map answers with a sound, named for the report. */
const CASES: readonly (readonly [string, (bus: EventBus<GameEvents>) => void])[] = [
  ['gold star', (b) => { b.emit('collectable:collected', { kind: 'goldStar', score: 1, combo: 0, pos: at, swept: false }); }],
  ['rare spawn', (b) => { b.emit('collectable:spawned', { id: 1, kind: 'purpleStar' }); }],
  ['expired', (b) => { b.emit('collectable:expired', { kind: 'goldStar' }); }],
  ['refused', (b) => { b.emit('collectable:refused', { kind: 'hullPlate', pos: at }); }],
  ['combo', (b) => { b.emit('combo:changed', { combo: 5 }); }],
  ['freeze', (b) => { b.emit('freeze:started', { duration: 3 }); }],
  ['player hit', (b) => { b.emit('player:hit', { livesLeft: 2, source: 'contact', hullDestroyed: false }); }],
  ['absorbed', (b) => { b.emit('player:absorbed', { source: 'projectile' }); }],
  ['hull damaged', (b) => { b.emit('player:damaged', { amount: 5, shield: 0, hull: 50, source: 'projectile' }); }],
  ['shield damaged', (b) => { b.emit('player:damaged', { amount: 5, shield: 10, hull: 50, source: 'projectile' }); }],
  ['scrap', (b) => { b.emit('scrap:collected', { kind: 'bullet', from: at }); }],
  ['died', (b) => { b.emit('player:died', { score: 1, level: 1 }); }],
  ['enemy spawning', (b) => { b.emit('enemy:spawning', { id: 1, type: 'shooter.teal', pos: at }); }],
  ['enemy ram', (b) => { b.emit('enemy:attackStarted', { id: 1, kind: 'ram' }); }],
  ['enemy burst', (b) => { b.emit('enemy:attackStarted', { id: 1, kind: 'burst' }); }],
  ['enemy beam', (b) => { b.emit('enemy:attackStarted', { id: 1, kind: 'beam' }); }],
  ['mastery', (b) => { b.emit('mastery:badge', { track: 'damage', badge: 'Bronze' }); }],
  ['blaster', (b) => { b.emit('weapon:fired', { weapon: 'starBlaster', pos: at, angle: 0 }); }],
  ['nose beam', (b) => { b.emit('weapon:fired', { weapon: 'noseBeam', pos: at, angle: 0 }); }],
  ['beam locked', (b) => { b.emit('beam:changed', { status: 'locked', overheated: true }); }],
  ['beam ready', (b) => { b.emit('beam:changed', { status: 'ready', overheated: false }); }],
  ['deflected', (b) => { b.emit('shot:deflected', { pos: at }); }],
  ['shot hit', (b) => { b.emit('shot:hit', { target: 'enemy', pos: at, heading: 0 }); }],
  ['burning', (b) => { b.emit('player:damaged', { amount: 1, shield: 9, hull: 50, source: 'beam' }); }],
  ['destroyer killed', (b) => { b.emit('enemy:killed', { id: 1, type: 'destroyer.teal', points: 1, cause: 'starBlaster', pos: at }); }],
  ['wingman fires', (b) => { b.emit('wingman:fired', { role: 'pirate', pos: at, angle: 0 }); }],
  ['wingman pulse', (b) => { b.emit('wingman:pulse', { role: 'berserker', pos: at, radius: 100 }); }],
  ['wingman lost', (b) => { b.emit('wingman:destroyed', { role: 'berserker', pos: at }); }],
  ['wingmen leave', (b) => { b.emit('wingmen:left', { role: 'berserker' }); }],
  ['part raised', (b) => { b.emit('component:raised', { id: 'armourPlating', level: 1, value: 1 }); }],
  ['wave', (b) => { b.emit('wave:started', { wave: 1 }); }],
  ['wave beaten', (b) => { b.emit('wave:cleared', { wave: 1, goal: 2, seconds: 3 }); }],
  ['perks', (b) => { b.emit('perk:offered', { choices: [], reason: 'boss' }); }],
  ['perk', (b) => { b.emit('perk:chosen', { perk: 'magnet', count: 1 }); }],
  ['last stand', (b) => { b.emit('boss:critical', { boss: 'meteorCommander' }); }],
  ...STRIKE_IDS.map((kind) => [`strike ${kind}`, (b: EventBus<GameEvents>) => { b.emit('danger:struck', { kind }); }] as const),
  ['enemy killed', (b) => { b.emit('enemy:killed', { id: 1, type: 'shooter.teal', points: 1, cause: 'starBlaster', pos: at }); }],
  [
    'shield on, then off',
    (b) => {
      b.emit('powerup:changed', { id: 'shield', status: 'active' });
      b.emit('powerup:changed', { id: 'shield', status: 'cooldown' });
    },
  ],
  [
    'ion ready',
    (b) => {
      b.emit('powerup:changed', { id: 'ionPulse', status: 'cooldown' });
      b.emit('powerup:changed', { id: 'ionPulse', status: 'ready' });
    },
  ],
  ['unlocked', (b) => { b.emit('powerup:unlocked', { id: 'shield' }); }],
  ['ion', (b) => { b.emit('ion:fired', { radius: 100, secondary: false }); }],
  ['radar', (b) => { b.emit('radar:ping', { positions: [], lead: 0 }); }],
  ['boss intro', (b) => { b.emit('boss:intro', { boss: 'meteorCommander', mini: false, skill: null }); }],
  ['boss damaged', (b) => { b.emit('boss:damaged', { boss: 'meteorCommander', hp: 1, max: 2, amount: 1 }); }],
  ['boss attack', (b) => { b.emit('boss:attack', { boss: 'meteorCommander', attack: 'summon' }); }],
  ['boss phase', (b) => { b.emit('boss:phase', { boss: 'meteorCommander', phase: 2 }); }],
  ['vulnerable', (b) => { b.emit('boss:vulnerable', { boss: 'meteorCommander', duration: 2 }); }],
  ['boss defeated', (b) => { b.emit('boss:defeated', { boss: 'meteorCommander', skill: null, reward: null, score: 1, pos: at, size: 100, last: true }); }],
  ['checkpoint', (b) => { b.emit('checkpoint:reached', { level: 5, score: 1 }); }],
  ['cleared', (b) => { b.emit('level:cleared', { level: 1, bonus: 0, noHit: false }); }],
  ['game over', (b) => { b.emit('game:over', { score: 1, level: 1, canContinue: false }); }],
];

/** Sounds deliberately shared by events that mean the same thing to the player. */
const SHARED: Readonly<Partial<Record<SoundId, readonly string[]>>> = {
  'shield-block': ['absorbed', 'shield damaged', 'deflected'],
  'player-hit': ['player hit', 'hull damaged'],
  'power-up-ready': ['beam ready', 'ion ready'],
  // The fire of a friend is friendly fire, only softer; and a lost friend is a lost protection.
  'player-blaster': ['blaster', 'wingman fires'],
  'power-up-ion-pulse': ['wingman pulse', 'ion'],
  'shield-down': ['wingman lost', 'shield on, then off'],
};

function soundsOf(emit: (bus: EventBus<GameEvents>) => void): SoundId[] {
  const audio = new RecordingAudio();
  const bus = new EventBus<GameEvents>();
  connectAudio(bus, audio, { endlessStartLevel: 76, rareCue: ['purpleStar'] });
  emit(bus);
  return audio.sounds;
}

describe('the audio event map', () => {
  const heard = new Map<SoundId, string[]>();
  for (const [name, emit] of CASES) {
    for (const id of new Set(soundsOf(emit))) heard.set(id, [...(heard.get(id) ?? []), name]);
  }

  it('answers every listed event with a sound', () => {
    for (const [name, emit] of CASES) {
      const sounds = soundsOf(emit);
      expect(sounds.length, name).toBeGreaterThan(0);
    }
  });

  it('gives every sound one meaning: only the listed groups share a sound', () => {
    for (const [id, names] of heard) expect(names, id).toEqual(SHARED[id] ?? [names[0]]);
  });

  it('gives every boss attack a sound of its own', () => {
    for (const id of SOUND_IDS.filter((sound) => sound.startsWith('attack.'))) {
      const attack = id.slice('attack.'.length) as GameEvents['boss:attack']['attack'];
      expect(soundsOf((b) => { b.emit('boss:attack', { boss: 'meteorCommander', attack }); })).toEqual([id]);
    }
  });

  it("never plays an enemy's or a boss's sound for the player's own events", () => {
    const own = ['refused', 'scrap', 'mastery', 'blaster', 'nose beam', 'beam locked', 'shield on, then off', 'ion'];
    for (const name of own) {
      const emit = CASES.find(([n]) => n === name)?.[1];
      if (emit === undefined) throw new Error(`no case ${name}`);
      for (const id of soundsOf(emit)) expect(id.startsWith('enemy-') || id.startsWith('boss-'), `${name}: ${id}`).toBe(false);
    }
    expect(soundsOf(CASES.find(([n]) => n === 'shield on, then off')?.[1] ?? (() => undefined))).toEqual(['power-up-shield', 'shield-down']);
  });

  it('plays the secondary Ion Pulse as the same sound, higher and softer', () => {
    const calls: { id: SoundId; rate?: number; volume?: number }[] = [];
    const audio = new RecordingAudio();
    audio.play = (id: SoundId, opts?: { rate?: number; volume?: number }): void => {
      calls.push({ id, ...opts });
    };
    const bus = new EventBus<GameEvents>();
    connectAudio(bus, audio, { endlessStartLevel: 76, rareCue: [] });
    bus.emit('ion:fired', { radius: 100, secondary: false });
    bus.emit('ion:fired', { radius: 100, secondary: true });
    expect(calls).toEqual([{ id: 'power-up-ion-pulse' }, { id: 'power-up-ion-pulse', rate: 1.4, volume: 0.6 }]);
  });
});

describe('effects stay bounded', () => {
  it('caps particles, rings and popups, dropping the oldest first', () => {
    const fx = new Effects();
    for (let i = 0; i < 100; i++) fx.burst(at, `#${String(i).padStart(6, '0')}`, 20, 100);
    expect(fx.particles).toHaveLength(EFFECT_CAPS.particles);
    expect(fx.particles.at(-1)?.color).toBe('#000099');
    for (let i = 0; i < 100; i++) fx.ring(at, '#fff', 0, 10, 1);
    for (let i = 0; i < 100; i++) fx.popup(at, String(i));
    expect(fx.rings).toHaveLength(EFFECT_CAPS.rings);
    expect(fx.popups).toHaveLength(EFFECT_CAPS.popups);
    expect(fx.popups.at(-1)?.text).toBe('99');
  });

  it('marks a refused pickup in the arena, and fewer particles with Reduce motion', () => {
    const bus = new EventBus<GameEvents>();
    const fx = new Effects();
    fx.connect(bus, () => at);
    bus.emit('collectable:refused', { kind: 'hullPlate', pos: at });
    expect(fx.particles.length).toBeGreaterThan(0);
    const calm = new Effects();
    calm.reducedMotion = true;
    calm.burst(at, '#fff', 20, 100);
    expect(calm.particles).toHaveLength(5);
  });
});

describe('frozen redraw pacing', () => {
  it('draws every frame while playing, and at most every 250 ms while frozen', () => {
    const t = new FrozenThrottle();
    expect([0, 16, 33].map((now) => t.due(now, false, false))).toEqual([true, true, true]);
    expect(t.due(50, true, false)).toBe(true);
    expect(t.due(66, true, false)).toBe(false);
    expect(t.due(50 + FROZEN_REDRAW_MS - 1, true, false)).toBe(false);
    expect(t.due(50 + FROZEN_REDRAW_MS, true, false)).toBe(true);
    expect(t.due(50 + FROZEN_REDRAW_MS + 16, true, true)).toBe(true);
    expect(t.due(50 + FROZEN_REDRAW_MS + 32, false, false)).toBe(true);
  });

  it('draws a frame the moment the arena freezes', () => {
    const t = new FrozenThrottle();
    expect(t.due(0, false, false)).toBe(true);
    expect(t.due(10, true, false)).toBe(true);
  });
});
