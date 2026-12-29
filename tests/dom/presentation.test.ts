/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { connectAudio } from '../../js/modules/audio/audio-director.ts';
import { MENU_THEME, playWhile, unlockOnFirstGesture, WINNER_THEME } from '../../js/modules/audio/menu-music.ts';
import { EventBus } from '../../js/modules/core/event-bus.ts';
import { connectedPads, GamepadInput, readSnapshot } from '../../js/modules/input/input-snapshot.ts';
import { KeyboardInput } from '../../js/modules/input/keyboard-input.ts';
import { TouchInput } from '../../js/modules/input/touch-input.ts';
import { DEFAULT_BINDINGS } from '../../js/modules/persistence/settings.ts';
import { Effects } from '../../js/modules/render/effects.ts';
import { Renderer } from '../../js/modules/render/renderer.ts';
import { SpriteCache, spriteNames } from '../../js/modules/render/sprite-cache.ts';
import { byId } from '../../js/modules/ui/dom.ts';
import type { GameEvents } from '../../js/modules/world/events.ts';
import type { World } from '../../js/modules/world/types.ts';
import { botInput } from '../../tooling/bot-pilot.ts';
import { installCanvas, loadIndexHtml, RecordingAudio } from '../helpers/dom-doubles.ts';
import { newWorld, run } from '../helpers/world.ts';
import { logRecords } from '../setup.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';

beforeEach(() => {
  loadIndexHtml();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});


describe('audio director', () => {
  it('plays sounds and music for a real game session', () => {
    const audio = new RecordingAudio();
    const world = newWorld({ startLevel: 15, seed: 3 });
    world.player.lives = 9;
    const off = connectAudio(world.events, audio, { endlessStartLevel: 76, rareCue: [] });
    run(world, 40, botInput);
    expect(audio.sounds.length).toBeGreaterThan(0);
    expect(audio.music).toContain('boss.meteorCommander');
    off();
    const before = audio.sounds.length;
    run(world, 5, botInput);
    expect(audio.sounds.length).toBe(before);
  });

  it('maps every collectable and outcome event', () => {
    const audio = new RecordingAudio();
    const events = new EventBus<GameEvents>();
    connectAudio(events, audio, { endlessStartLevel: 76, rareCue: [] });
    for (const kind of ['goldStar', 'greenStar', 'blueStar', 'purpleStar', 'redRocket', 'azureBomb'] as const) {
      events.emit('collectable:collected', { kind, score: 1, combo: 0, pos: { x: 0, y: 0 }, swept: false });
    }
    events.emit('game:over', { score: 1, level: 1, canContinue: false });
    events.emit('game:victory', { score: 1 });
    expect(new Set(audio.sounds).size).toBe(7);
    expect(audio.sounds).toContain('collectable-bomb');
    expect(audio.music).toEqual(['gameOver', 'victory']);
  });

  it('picks the music variant for levels, Endless and the first of several bosses', () => {
    const audio = new RecordingAudio();
    const events = new EventBus<GameEvents>();
    connectAudio(events, audio, { endlessStartLevel: 76, rareCue: [] });
    events.emit('flow:phase', { phase: 'intro', level: 5 });
    events.emit('flow:phase', { phase: 'intro', level: 80 });
    events.emit('boss:intro', { boss: 'theMachine', mini: false, skill: null });
    events.emit('boss:intro', { boss: 'cosmicHorror', mini: false, skill: null });
    events.emit('flow:phase', { phase: 'bossIntro', level: 80 });
    expect(audio.music).toEqual(['level', 'endless', 'boss.theMachine']);
    // The same level again, after a continue.
    events.emit('boss:intro', { boss: 'theMachine', mini: false, skill: null });
    expect(audio.music.at(-1)).toBe('boss.theMachine');
    expect(audio.music).toHaveLength(4);
    events.emit('boss:defeated', { boss: 'theMachine', skill: null, reward: null, score: 1, pos: { x: 640, y: 360 }, size: 120, last: true });
    expect(audio.music.at(-1)).toBe('endless');
  });

  it('keeps the theme looping until a boss and returns to it after', () => {
    const audio = new RecordingAudio();
    const events = new EventBus<GameEvents>();
    connectAudio(events, audio, { endlessStartLevel: 76, rareCue: [] });
    for (const level of [1, 2, 3]) {
      events.emit('flow:phase', { phase: 'intro', level });
      events.emit('flow:phase', { phase: 'active', level });
      events.emit('level:cleared', { level, bonus: 0, noHit: true });
    }
    events.emit('player:died', { score: 1, level: 3 });
    expect(new Set(audio.music)).toEqual(new Set(['level']));
    events.emit('boss:intro', { boss: 'skullReaper', mini: false, skill: null });
    events.emit('boss:defeated', { boss: 'skullReaper', skill: null, reward: null, score: 1, pos: { x: 640, y: 360 }, size: 120, last: true });
    expect(audio.music.slice(-2)).toEqual(['boss.skullReaper', 'level']);
  });

  it('plays the gloomy theme from Game Over until the run continues', () => {
    const audio = new RecordingAudio();
    const events = new EventBus<GameEvents>();
    connectAudio(events, audio, { endlessStartLevel: 76, rareCue: [] });
    events.emit('flow:phase', { phase: 'intro', level: 80 });
    events.emit('boss:intro', { boss: 'skullReaper', mini: true, skill: null });
    events.emit('game:over', { score: 1, level: 80, canContinue: true });
    expect(audio.currentMusic).toBe('gameOver');
    expect(audio.sounds).toContain('ui-game-over');
    events.emit('flow:phase', { phase: 'intro', level: 78 });
    expect(audio.music.slice(-3)).toEqual(['boss.skullReaper', 'gameOver', 'endless']);
  });

  it('gives every gameplay moment its own sound', () => {
    const audio = new RecordingAudio();
    const events = new EventBus<GameEvents>();
    connectAudio(events, audio, { endlessStartLevel: 76, rareCue: [] });
    const pos = { x: 0, y: 0 };
    events.emit('collectable:expired', { kind: 'goldStar' });
    for (const combo of [4, 5, 6, 0]) events.emit('combo:changed', { combo });
    events.emit('freeze:started', { duration: 3 });
    events.emit('player:hit', { livesLeft: 2, source: 'beam', hullDestroyed: false });
    events.emit('player:absorbed', { source: 'contact' });
    events.emit('enemy:spawning', { id: 1, type: 'rammer.teal', pos });
    for (const kind of ['ram', 'burst', 'beam'] as const) events.emit('enemy:attackStarted', { id: 1, kind });
    events.emit('enemy:killed', { id: 1, type: 'rammer.teal', points: 1, cause: 'starPower', pos });
    events.emit('powerup:changed', { id: 'shield', status: 'ready' });
    events.emit('powerup:changed', { id: 'shield', status: 'active' });
    events.emit('powerup:changed', { id: 'shield', status: 'cooldown' });
    events.emit('powerup:changed', { id: 'shield', status: 'ready' });
    events.emit('powerup:changed', { id: 'starPower', status: 'active' });
    events.emit('powerup:changed', { id: 'starPower', status: 'ready' });
    events.emit('powerup:unlocked', { id: 'radar' });
    events.emit('ion:fired', { radius: 100, secondary: false });
    events.emit('radar:ping', { positions: [], lead: 1 });
    events.emit('boss:damaged', { boss: 'cosmicHorror', hp: 9, max: 10, amount: 1 });
    events.emit('boss:attack', { boss: 'cosmicHorror', attack: 'summon' });
    events.emit('boss:attack', { boss: 'cosmicHorror', attack: 'realityWarp' });
    events.emit('boss:phase', { boss: 'cosmicHorror', phase: 1 });
    events.emit('boss:phase', { boss: 'cosmicHorror', phase: 2 });
    events.emit('boss:vulnerable', { boss: 'cosmicHorror', duration: 2 });
    events.emit('checkpoint:reached', { level: 16, score: 1 });
    expect(audio.sounds).toEqual([
      'collectable-expire',
      'combo-up',
      'enemy-frozen',
      'player-hit',
      'shield-block',
      'enemy-spawn',
      'enemy-ram',
      'enemy-shoot',
      'enemy-laser',
      'enemy-die',
      'power-up-shield',
      'shield-down',
      'power-up-ready',
      'star-power-end',
      'ui-unlock',
      'power-up-ion-pulse',
      'power-up-radar',
      'boss-hit',
      'attack.summon',
      'attack.realityWarp',
      'boss-phase',
      'boss-vulnerable',
      'ui-checkpoint',
    ]);
  });
});

describe('menu music', () => {
  it('starts audio on the first gesture only', () => {
    const audio = new RecordingAudio();
    const page = new EventTarget();
    unlockOnFirstGesture(audio, page);
    page.dispatchEvent(new Event('pointerdown'));
    page.dispatchEvent(new Event('keydown'));
    expect(audio.unlocks).toBe(1);
  });

  it('plays the winner theme while a dialog is open and restores the menu theme', async () => {
    const audio = new RecordingAudio();
    audio.playMusic(MENU_THEME);
    let close = (): void => undefined;
    const done = playWhile(audio, WINNER_THEME, new Promise<void>((resolve) => (close = resolve)));
    expect(audio.currentMusic).toBe('victory');
    close();
    await done;
    expect(audio.music).toEqual(['main', 'victory', 'main']);
  });

  it('leaves newer music alone and survives a failed dialog', async () => {
    const audio = new RecordingAudio();
    const done = playWhile(audio, WINNER_THEME, Promise.reject(new Error('closed by reset')));
    audio.playMusic('boss.skullReaper');
    await done;
    expect(audio.music).toEqual(['victory', 'boss.skullReaper']);
    expect(logRecords.some((r) => r.event === 'audio.themeDialogFailed')).toBe(true);
  });
});

describe('effects', () => {
  it('spawns particles and popups from events and decays them', () => {
    const fx = new Effects();
    const events = new EventBus<GameEvents>();
    fx.connect(events, () => ({ x: 100, y: 100 }));
    events.emit('enemy:killed', { id: 1, type: 'rammer.teal', points: 10, cause: 'ionPulse', pos: { x: 5, y: 5 } });
    events.emit('player:hit', { livesLeft: 2, source: 'contact', hullDestroyed: false });
    expect(fx.particles.length).toBeGreaterThan(0);
    expect(fx.shake).toBeGreaterThan(0);
    for (let i = 0; i < 300; i++) fx.update(1 / 60);
    expect(fx.particles).toHaveLength(0);
    expect(fx.shake).toBe(0);
  });

  it('uses fewer particles with reduced motion', () => {
    const normal = new Effects();
    const reduced = new Effects();
    reduced.reducedMotion = true;
    normal.burst({ x: 0, y: 0 }, '#fff', 20, 100);
    reduced.burst({ x: 0, y: 0 }, '#fff', 20, 100);
    expect(reduced.particles.length).toBeLessThan(normal.particles.length);
    normal.clear();
    expect(normal.particles).toHaveLength(0);
  });
});

describe('renderer', () => {
  const LEVELS = [1, 15, 30, 45, 60, 75, 44] as const;
  const setup = (): { rec: ReturnType<typeof installCanvas>; fx: Effects; renderer: Renderer } => {
    const rec = installCanvas();
    const fx = new Effects();
    const renderer = new Renderer(byId('arena', HTMLCanvasElement), new SpriteCache(), fx, () => ({ hull: '#daa520', decal: '#ffffff', futuristicDesign: 'white', ...STANDARD_WEAPONS }));
    renderer.render(null, 1, 1 / 60);
    return { rec, fx, renderer };
  };
  const livingWorld = (level: number, fx: Effects): World => {
    const world = newWorld({ startLevel: level, seed: level });
    world.player.lives = 9;
    world.player.starPower = 2;
    fx.connect(world.events, () => world.player.pos);
    return world;
  };

  // One test per level: together they play 70 s of the game, too long for one time limit on a busy computer.
  it.each(LEVELS)('draws every layer of a live world at level %i without throwing', (level) => {
    const { rec, fx, renderer } = setup();
    const world = livingWorld(level, fx);
    for (let i = 0; i < 20; i++) {
      run(world, 0.5, botInput);
      renderer.render(world, 0.5, 1 / 60);
    }
    renderer.dispose();
    expect(rec.calls).toContain('fillRect');
    // The Machine's level has no dashed cue in its first seconds.
    expect(level === 45 || rec.calls.includes('setLineDash')).toBe(true);
  });

  it('goes from world to world with one renderer, also with reduced motion', () => {
    const { rec, fx, renderer } = setup();
    for (const level of LEVELS) {
      const world = livingWorld(level, fx);
      run(world, 0.5, botInput);
      renderer.render(world, 0.5, 1 / 60);
    }
    renderer.reducedMotion = true;
    renderer.render(newWorld(), 1, 1 / 60);
    renderer.dispose();
    expect(rec.calls).toContain('fillRect');
    expect(rec.calls).toContain('ResizeObserver.disconnect');
  });

  it('lists every design sprite and returns null before loading', () => {
    installCanvas();
    expect(spriteNames()).toContain('player-avatar');
    expect(new SpriteCache().get('player-avatar', '#fff', 32)).toBeNull();
  });
});

describe('input', () => {
  const keyboard = (enabled = true): { kb: KeyboardInput; actions: string[] } => {
    const actions: string[] = [];
    const kb = new KeyboardInput(window, {
      bindings: () => DEFAULT_BINDINGS,
      enabled: () => enabled,
      onAction: (a) => actions.push(a),
    });
    return { kb, actions };
  };
  const key = (type: 'keydown' | 'keyup', code: string, repeat = false): void => {
    window.dispatchEvent(new KeyboardEvent(type, { code, repeat }));
  };

  it('plays on in a browser without gamepads', () => {
    expect(connectedPads({})).toEqual([]);
    const pads = [null];
    expect(connectedPads({ getGamepads: () => pads })).toBe(pads);
  });

  it('maps held keys to movement and presses to edges', () => {
    const { kb, actions } = keyboard();
    const pad = new GamepadInput();
    key('keydown', 'KeyD');
    key('keydown', 'KeyW');
    const shieldCode = DEFAULT_BINDINGS.shield[0];
    key('keydown', shieldCode);
    key('keydown', shieldCode, true);
    expect(readSnapshot(kb, null, pad)).toEqual({
      moveX: 0,
      moveY: 0,
      turnX: 1,
      thrustHeld: true,
      brakeHeld: false,
      shieldPressed: true,
      ionPressed: false,
      fireHeld: false,
      beamHeld: false,
    });
    expect(readSnapshot(kb, null, pad).shieldPressed).toBe(false);
    key('keydown', DEFAULT_BINDINGS.fire[0]);
    expect(readSnapshot(kb, null, pad).fireHeld).toBe(true);
    key('keyup', DEFAULT_BINDINGS.fire[0]);
    expect(readSnapshot(kb, null, pad).fireHeld).toBe(false);
    key('keyup', 'KeyD');
    expect(readSnapshot(kb, null, pad).turnX).toBe(0);
    expect(readSnapshot(kb, null, pad).moveX).toBe(0);
    key('keydown', DEFAULT_BINDINGS.pause[0]);
    expect(actions).toEqual(['pause']);
    window.dispatchEvent(new Event('blur'));
    expect(kb.held('up')).toBe(false);
    kb.dispose();
  });

  it('ignores keys while disabled', () => {
    const { kb, actions } = keyboard(false);
    key('keydown', 'KeyD');
    key('keydown', DEFAULT_BINDINGS.pause[0]);
    expect(kb.held('right')).toBe(false);
    expect(actions).toEqual([]);
    kb.reset();
    kb.dispose();
  });

  it('reads the touch stick and buttons', () => {
    const zone = byId('touch-zone', HTMLElement);
    zone.setPointerCapture = vi.fn();
    const touch = new TouchInput({
      zone,
      stick: byId('touch-stick', HTMLElement),
      knob: byId('touch-knob', HTMLElement),
      shield: byId('touch-shield', HTMLButtonElement),
      ion: byId('touch-ion', HTMLButtonElement),
      fire: byId('touch-fire', HTMLButtonElement),
      beam: byId('touch-beam', HTMLButtonElement),
    });
    const pointer = (type: string, x: number, y: number): void => {
      const event = new MouseEvent(type, { clientX: x, clientY: y });
      Object.defineProperty(event, 'pointerId', { value: 1 });
      zone.dispatchEvent(event);
    };
    pointer('pointerdown', 60, 60);
    pointer('pointermove', 180, 60);
    expect(touch.move).toEqual({ x: 1, y: 0 });
    pointer('pointerup', 0, 0);
    expect(touch.move).toEqual({ x: 0, y: 0 });
    byId('touch-ion', HTMLButtonElement).click();
    expect(touch.takeIon()).toBe(true);
    expect(touch.takeIon()).toBe(false);
    byId('touch-shield', HTMLButtonElement).click();
    expect(touch.takeShield()).toBe(true);
  });

  it('reads a gamepad stick with a dead zone and button edges', () => {
    const pad = new GamepadInput();
    const gamepad = (axes: number[], pressed: number[]): Gamepad =>
      ({
        connected: true,
        axes,
        buttons: Array.from({ length: 10 }, (_, i) => ({ pressed: pressed.includes(i), touched: false, value: 0 })),
      }) as unknown as Gamepad;
    pad.poll([null, gamepad([0.1, 0.1], [])]);
    expect(pad.move).toEqual({ x: 0, y: 0 });
    pad.poll([gamepad([0.8, 0], [0, 9])]);
    expect(pad.move).toEqual({ x: 0.8, y: 0 });
    expect(pad.takePause()).toBe(true);
    pad.poll([gamepad([0.8, 0], [0, 9])]);
    expect(pad.takePause()).toBe(false);
    expect(pad.take(0)).toBe(true);
    pad.poll([]);
    expect(pad.move).toEqual({ x: 0, y: 0 });
  });
});
