/**
 * @vitest-environment jsdom
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShipLook } from '../../js/modules/accounts/ship-look.ts';
import { SpriteCache } from '../../js/modules/render/sprite-cache.ts';
import { type ArenaFrame, ENEMY_IDS, GameArena, SHIP_SIZE } from '../../sandbox/game-arena.ts';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { installCanvas, type RecordingContext } from '../helpers/dom-doubles.ts';
import { STANDARD_WEAPONS } from '../helpers/ship-look.ts';
import { config } from '../helpers/world.ts';

const look = (): ShipLook => ({ hull: '#daa520', decal: null, futuristicDesign: 'hunter', ...STANDARD_WEAPONS });
const SHIP = { x: 400, y: 300, vx: 0, vy: 0, angle: 0 };
const BOT = { x: 200, y: 300, cd: 2, beam: false };
const frame = (over: Partial<ArenaFrame> = {}): ArenaFrame =>
  ({ time: 1, dt: 0.016, width: 1280, height: 720, thrust: 0, starPower: false, bots: [], obstacles: [], enemy: null, ...over });

let rec: RecordingContext;
let host: HTMLCanvasElement;

beforeEach(() => {
  document.body.innerHTML = '<div><canvas></canvas></div>';
  rec = installCanvas();
  const found = document.querySelector('canvas');
  if (found === null) throw new Error('no canvas');
  host = found;
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function arena(style: VisualStyleId): GameArena {
  const sprites = new SpriteCache();
  vi.spyOn(sprites, 'style', 'get').mockReturnValue(style);
  return new GameArena(rec.context, sprites, host, look);
}

/** Canvas calls while `draw` runs. */
function during(draw: () => void): string[] {
  const from = rec.calls.length;
  draw();
  return rec.calls.slice(from);
}

describe('the arena of the game in the sandbox', () => {
  it('knows every enemy and the size of the ship', () => {
    expect(ENEMY_IDS).toEqual(config().enemiesByIndex.map((def) => def.id));
    expect(SHIP_SIZE).toBe(config().rules.player.size);
  });

  it.each(['retro', 'modern', 'futuristic'] as const)('draws enemies, their beams and obstacles with the painters of the game in %s', (style) => {
    const shown = arena(style);
    shown.update(frame(), SHIP);
    const empty = during(() => { shown.drawBack(); }).length;
    for (const over of [
      { bots: [BOT] },
      { bots: [{ ...BOT, cd: 1, beam: true }] },
      { obstacles: [{ type: 'circle', x: 500, y: 300, radius: 24, state: 'live' }] },
      { obstacles: [{ type: 'band', y: 300, height: 40, gapX: 500, gapWidth: 60, state: 'telegraph' }] },
    ] satisfies Partial<ArenaFrame>[]) {
      shown.update(frame(over), SHIP);
      expect(during(() => { shown.drawBack(); }).length).toBeGreaterThan(empty);
    }
    shown.update(frame({ obstacles: [{ type: 'rect', x: 500, y: 300, width: 40, height: 40, state: 'expired' }] }), SHIP);
    expect(during(() => { shown.drawBack(); })).toHaveLength(empty);
  });

  it('warns before a bot attacks', () => {
    const shown = arena('retro');
    shown.update(frame({ bots: [BOT] }), SHIP);
    // The first frame also paints the sprites once for the cache.
    shown.drawBack();
    const calm = during(() => { shown.drawBack(); });
    shown.update(frame({ bots: [{ ...BOT, cd: 0.3 }] }), SHIP);
    expect(during(() => { shown.drawBack(); }).length).toBeGreaterThan(calm.length);
  });

  it('shows a kill, a hit and the exhaust in the page in Modern', () => {
    const shown = arena('modern');
    shown.update(frame({ bots: [BOT], thrust: 1 }), SHIP);
    shown.killed(BOT);
    shown.shipHit();
    shown.update(frame({ thrust: 1 }), SHIP);
    const under = shown.viewsUnder().map((view) => view.shape);
    expect(under).toContain('shell');
    expect(under).toContain('disc');
    expect(shown.viewsOver().map((view) => view.shape)).toContain('splintersMany');
    expect(during(() => { shown.drawBehindShip(); })).toEqual([]);
    shown.drawFront();
    expect(document.querySelector('.modern-effects-layer svg')?.childElementCount).toBeGreaterThan(0);
  });

  it('paints Star Power and the exhaust on the canvas in the other styles', () => {
    const shown = arena('futuristic');
    shown.update(frame(), SHIP);
    const calm = during(() => { shown.drawBehindShip(); }).length;
    shown.update(frame({ thrust: 1, starPower: true }), SHIP);
    expect(during(() => { shown.drawBehindShip(); }).length).toBeGreaterThan(calm);
    expect([shown.viewsUnder(), shown.viewsOver()]).toEqual([[], []]);
  });

  it('shakes after a hit and moves Retro in whole steps on its grid', () => {
    const retro = arena('retro');
    expect(Math.abs(retro.shake().x)).toBe(0);
    retro.shipHit();
    vi.spyOn(Math, 'random').mockReturnValue(1);
    expect(retro.shake().x).toBeGreaterThan(0);
    expect(retro.grid).toBe(2);
    expect(retro.pictureTime(1.01)).toBe(1);
    expect(arena('modern').pictureTime(1.01)).toBe(1.01);
  });
});

describe('the sandbox page', () => {
  const page = readFileSync(join(process.cwd(), 'sandbox', 'starship-sandbox.html'), 'utf8');

  it('leaves enemies, exhaust, explosions and fallback ships to the game', () => {
    for (const call of ['gameArena.drawBack()', 'gameArena.drawBehindShip()', 'gameArena.drawFront()', 'gameArena.viewsUnder()', 'gameArena.viewsOver()', 'gameArena.killed(d)', 'drawShipParts(']) expect(page).toContain(call);
    expect(page).not.toContain('spawnParticle');
  });

  it('shows the beam of the player in Modern as the lines of the game', () => {
    expect(page).toContain("new ModernBeamLines(document.getElementById('modern-beams'), 'over')");
    expect(page).toContain('beamStrokes.push(...playerBeamStrokes(beamSegment, beamLook.colour))');
    expect(readFileSync(join(process.cwd(), 'sandbox', 'workbench.css'), 'utf8')).toMatch(/\.modern-beams-over line \{\s*mix-blend-mode: screen;/u);
  });

  it('shows the background of the game under its canvas and the HUD over it', () => {
    const order = ['id="stage-background"', 'id="gameCanvas"', 'id="modern-beams"', 'id="svg-rig"', 'id="modern-effects"', 'id="stage-hud"'].map((part) => page.indexOf(part));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order[0]).toBeGreaterThan(0);
  });
});
