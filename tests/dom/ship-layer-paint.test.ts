/**
 * @vitest-environment jsdom
 *
 * Painting the ship layers (spec 20.6): back to front through one ship
 * transform, each in its colour; player shots and beams glow in the
 * decal colour with a fixed light core (D-15); the shield glows in the
 * hull colour with a light rim (P-17).
 */
import { describe, expect, it } from 'vitest';
import type { ShipLook } from '../../js/modules/accounts/ship-look.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { campaignEnd } from '../../js/modules/progression/level-planner.ts';
import { Exhaust } from '../../js/modules/render/exhaust.ts';
import { FirePresenter } from '../../js/modules/render/fire-presenter.ts';
import { PlayerPainter } from '../../js/modules/render/player-painter.ts';
import type { DrawFrame } from '../../js/modules/render/presenter.ts';
import { BEAM_CORE, SHIELD_RIM, SHOT_CORE, WEAPON_COLOUR, retroHull, withAlpha } from '../../js/modules/render/ship-module-painter.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import type { World } from '../../js/modules/world/types.ts';
import { config, newWorld } from '../helpers/world.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';

/** A sprite cache that always has the sprite, logging each request into the shared log. */
class LoggedSprites extends SpriteCache {
  constructor(readonly log: string[], private readonly visualStyle: VisualStyleId = 'modern') {
    super();
  }

  override get style(): VisualStyleId {
    return this.visualStyle;
  }

  override get(name: string, color: string): HTMLCanvasElement {
    this.log.push(`sprite ${name} ${color}`);
    return document.createElement('canvas');
  }
}

/** A 2D context that logs every call and every colour it is given, in order. */
function loggingContext(log: string[]): CanvasRenderingContext2D {
  const store = new Map<PropertyKey, unknown>();
  const gradient = { addColorStop: (_at: number, colour: string) => log.push(`stop ${colour}`) };
  const proxy: object = new Proxy(
    {},
    {
      get(_t, key) {
        if (store.has(key)) return store.get(key);
        if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => gradient;
        return () => {
          log.push(String(key));
          return proxy;
        };
      },
      set(_t, key, value) {
        if (key === 'fillStyle' || key === 'strokeStyle') log.push(`${key} ${typeof value === 'string' ? value : 'gradient'}`);
        store.set(key, value);
        return true;
      },
    },
  );
  return proxy as CanvasRenderingContext2D;
}

const LOOK: ShipLook = { hull: '#dcc300', decal: '#ff2299', futuristicDesign: 'white', ...STANDARD_WEAPONS };

function armedEndless(): World {
  const w = newWorld({ mode: 'endless', startLevel: campaignEnd(config()) + 1 });
  w.run.arsenal.blaster = true;
  w.run.arsenal.alienLaser = true;
  w.run.arsenal.energyCapacity = 50;
  w.player.sinceHit = 99;
  return w;
}

function paint(w: World, look: ShipLook, style: VisualStyleId = 'modern'): string[] {
  const log: string[] = [];
  const painter = new PlayerPainter(new LoggedSprites(log, style), new Exhaust(), () => look);
  painter.draw({ ctx: loggingContext(log), time: 0, reducedMotion: true }, w, w.player.pos, false);
  return log;
}

describe('shared Retro hull painter', () => {
  it('scales the same pixel geometry and progression details for any preview size', () => {
    const small: string[] = [];
    const large: string[] = [];
    const record = (log: string[]) => new Proxy({}, { get: (_target, key) => key === 'fillRect' || key === 'save' || key === 'restore' ? (...args: unknown[]) => log.push(key + (args.length ? ' ' + args.join(',') : '')) : undefined, set: () => true }) as CanvasRenderingContext2D;
    retroHull(record(small), 48, LOOK.hull, 1);
    retroHull(record(large), 108, LOOK.hull, 10);
    expect(small.filter((entry) => entry.startsWith('fillRect')).length).toBe(8);
    expect(large.filter((entry) => entry.startsWith('fillRect')).length).toBe(13);
    expect(small.find((entry) => entry.startsWith('fillRect'))).toBe('fillRect -12,-6,27,9');
    expect(large.find((entry) => entry.startsWith('fillRect'))).toBe('fillRect -24,-12,60,24');
  });
});

describe('ship layers on the canvas', () => {
  it('renders Retro as a recolourable pixel hull without requesting ship sprites', () => {
    const log = paint(armedEndless(), LOOK, 'retro');
    expect(log).toContain(`fillStyle ${LOOK.hull}`);
    expect(log.filter((call) => call === 'fillRect').length).toBeGreaterThanOrEqual(8);
    expect(log.some((call) => call.startsWith('sprite '))).toBe(false);
  });

  it('draws Modern hull and attached layers in one transform without a duplicate decal sprite', () => {
    const log = paint(armedEndless(), LOOK);
    const marks = [
      log.indexOf('rotate'),
      log.indexOf(`fillStyle ${LOOK.hull}`),
      log.indexOf(`fillStyle ${LOOK.decal}`),
      log.indexOf(`sprite player-avatar ${LOOK.hull}`),
      log.lastIndexOf(`fillStyle ${LOOK.decal}`),
      log.indexOf(`sprite player-decal ${LOOK.decal}`),
    ];
    expect(marks.slice(0, 5).every((m) => m >= 0)).toBe(true);
    expect(marks[5]).toBe(-1);
    expect([...marks.slice(0, 5)].sort((a, b) => a - b)).toEqual(marks.slice(0, 5));
    expect(log.filter((c) => c === 'rotate')).toHaveLength(1);
  });

  it('keeps the Retro single-colour and Modern split-colour policies on attached ship components', () => {
    const retroWorld = armedEndless();
    retroWorld.player.thrust = 1;
    const retro = paint(retroWorld, LOOK, 'retro');
    expect(retro).toContain(`stop ${withAlpha(LOOK.hull, 0.55)}`);
    expect(retro).toContain(`fillStyle ${LOOK.hull}`);
    expect(retro).not.toContain(`fillStyle ${LOOK.decal}`);

    const modernWorld = armedEndless();
    modernWorld.player.thrust = 1;
    const modern = paint(modernWorld, LOOK, 'modern');
    expect(modern).toContain(`stop ${withAlpha(LOOK.hull, 0.55)}`);
    expect(modern).toContain(`fillStyle ${LOOK.hull}`);
    expect(modern).toContain(`fillStyle ${LOOK.decal}`);
  });

  it('keeps every weapon part a glow around a light core', () => {
    const log = paint(armedEndless(), LOOK);
    expect(log).toContain(`fillStyle ${SHOT_CORE}`);
    expect(log).toContain(`fillStyle ${BEAM_CORE}`);
  });

  it('falls back to the weapons own colours without a decal', () => {
    const log = paint(armedEndless(), { hull: LOOK.hull, decal: null, futuristicDesign: 'white', ...STANDARD_WEAPONS });
    expect(log).toContain(`fillStyle ${WEAPON_COLOUR.blaster}`);
    expect(log).toContain(`fillStyle ${WEAPON_COLOUR.beam}`);
    expect(log.some((c) => c.startsWith('sprite player-decal'))).toBe(false);
  });

  it('draws the raised shield last, in the hull colour with a light rim', () => {
    const w = armedEndless();
    w.powers.shield.status = 'active';
    w.powers.shield.remaining = 5;
    const log = paint(w, { hull: '#030414', decal: null, futuristicDesign: 'white', ...STANDARD_WEAPONS });
    const decal = log.lastIndexOf('sprite player-avatar #030414');
    const glow = log.indexOf('strokeStyle #030414');
    const rim = log.indexOf(`strokeStyle ${SHIELD_RIM}`);
    expect(decal).toBeGreaterThan(0);
    expect(glow).toBeGreaterThan(decal);
    expect(rim).toBeGreaterThan(glow);
  });

  it('shows the hull blinking without its layers, but keeps the shield', () => {
    const w = armedEndless();
    w.powers.shield.status = 'active';
    w.powers.shield.remaining = 5;
    const log: string[] = [];
    const painter = new PlayerPainter(new LoggedSprites(log), new Exhaust(), () => LOOK);
    painter.draw({ ctx: loggingContext(log), time: 0, reducedMotion: true }, w, w.player.pos, true);
    expect(log.some((c) => c.startsWith('sprite player-avatar'))).toBe(false);
    expect(log).toContain(`strokeStyle ${SHIELD_RIM}`);
  });
});

describe('player shots and beams (D-15)', () => {
  function fire(look: ShipLook): string[] {
    const w = armedEndless();
    w.playerShots.push({ id: 1, pos: { x: 100, y: 100 }, vel: { x: 300, y: 0 }, life: 1, damage: 10, dead: false });
    w.run.arsenal.beam.status = 'firing';
    w.run.arsenal.beam.timer = 0.2;
    const log: string[] = [];
    const frame: DrawFrame = {
      ctx: loggingContext(log),
      time: 0,
      reducedMotion: true,
      dt: 0,
      at: (b) => b.pos,
      width: 1280,
      height: 720,
    };
    new FirePresenter(new LoggedSprites(log), () => look).draw(frame, w);
    return log;
  }

  it('glows in the decal colour and keeps the light cores', () => {
    const log = fire(LOOK);
    expect(log).toContain(`strokeStyle ${withAlpha(LOOK.decal ?? '', 0.85)}`);
    expect(log).toContain(`strokeStyle ${withAlpha(LOOK.decal ?? '', 0.9)}`);
    expect(log).toContain(`strokeStyle ${SHOT_CORE}`);
    expect(log).toContain(`strokeStyle ${BEAM_CORE}`);
  });

  it('keeps todays orange and magenta without a decal', () => {
    const log = fire({ hull: LOOK.hull, decal: null, futuristicDesign: 'white', ...STANDARD_WEAPONS });
    expect(log).toContain(`strokeStyle ${withAlpha(WEAPON_COLOUR.blaster, 0.85)}`);
    expect(log).toContain(`strokeStyle ${withAlpha(WEAPON_COLOUR.beam, 0.9)}`);
  });
});
