import { describe, expect, it } from 'vitest';
import { extractWorldObservation, STATUS } from '../../js/modules/ai/world-view.ts';
import { spawnBeam, spawnHazard } from '../../js/modules/combat/spawn.ts';
import type { HazardShape, World } from '../../js/modules/world/types.ts';
import { newWorld, runUntil } from '../helpers/world.ts';

const ZONE = { owner: 1, telegraph: 1, active: 0.5 } as const;

/** An empty campaign field, the ship in its middle. */
function field(): World {
  const w = newWorld();
  w.enemies.length = 0;
  w.projectiles.length = 0;
  w.collectables.length = 0;
  w.spawners.radar.length = 0;
  w.player.pos = { x: w.config.rules.arena.width / 2, y: w.config.rules.arena.height / 2 };
  return w;
}

/** The nearest row, its place given in pixels from the ship. */
function nearest(w: World): { x: number; y: number; kind: number[]; a: number; b: number } {
  const [dx = 0, dy = 0, , , k = 0, l = 0, a = 0, b = 0] = extractWorldObservation(w).entities[0] ?? [];
  const { width, height } = w.config.rules.arena;
  return { x: Math.round((dx * width) / 2), y: Math.round((dy * height) / 2), kind: [k, l], a, b };
}

const status = (w: World, key: (typeof STATUS)[number]): number => extractWorldObservation(w).status[STATUS.indexOf(key)] ?? Number.NaN;

describe('what the model sees of the real game', () => {
  it('shows a boss as an enemy with a health above 1', () => {
    const w = newWorld({ startLevel: 15 });
    runUntil(w, () => w.flow.phase === 'bossFight', 10);
    const [boss] = w.bosses;
    if (boss === undefined) throw new Error('no boss');
    const seen = (): number[] | undefined => extractWorldObservation(w).entities.find((row) => (row[6] ?? 0) > 1);
    expect(seen()?.slice(4, 7)).toEqual([1, 0, 2]);
    boss.hp = boss.maxHp / 2;
    expect(seen()?.[6]).toBe(1.5);
    expect(status(w, 'boss')).toBe(1);
    boss.defeated = true;
    expect(seen()).toBeUndefined();
    expect(status(w, 'boss')).toBe(0);
  });

  it.each<[string, (x: number, y: number) => HazardShape, { x: number; y: number }]>([
    ['the edge of a circle', (x, y) => ({ type: 'circle', x: x + 200, y, r: 50 }), { x: 150, y: 0 }],
    ['the ship itself inside a circle', (x, y) => ({ type: 'circle', x: x + 20, y, r: 50 }), { x: 0, y: 0 }],
    ['the corner of a box', (x, y) => ({ type: 'rect', x: x + 30, y: y - 90, w: 50, h: 50 }), { x: 30, y: -40 }],
    ['the nearer side of a gap', (x, y) => ({ type: 'band', y, h: 40, gapX: x - 100, gapW: 160 }), { x: 60, y: 0 }],
  ])('shows a danger zone at %s', (_, shape, at) => {
    const w = field();
    spawnHazard(w, { kind: 'toxicCloud', shape: shape(w.player.pos.x, w.player.pos.y), ...ZONE });
    expect(nearest(w)).toMatchObject({ ...at, kind: [0, 1] });
  });

  it('counts the warning of a zone down and drops it when it is over', () => {
    const w = field();
    const zone = spawnHazard(w, { kind: 'orbital', shape: { type: 'circle', x: 0, y: 0, r: 40 }, ...ZONE });
    expect(nearest(w)).toMatchObject({ a: 1.5, b: -1 });
    zone.age = 1.25;
    expect(nearest(w)).toMatchObject({ a: 0.25, b: 0 });
    zone.age = 1.5;
    expect(extractWorldObservation(w).entity_mask[0]).toBe(0);
  });

  it('shows a beam at its point nearest to the ship', () => {
    const w = field();
    const { x, y } = w.player.pos;
    spawnBeam(w, { kind: 'enemy', ownerIsBoss: false, origin: { x: x - 200, y: y + 70 }, angle: 0, length: 400, width: 8, hitWidth: 6, ...ZONE });
    expect(nearest(w)).toMatchObject({ x: 0, y: 70, kind: [0, 1], b: -1 });
  });

  it('shows an announced star and the eye of a boss as something to fly to', () => {
    const w = field();
    const { x, y } = w.player.pos;
    w.spawners.radar.push({ pos: { x: x + 100, y }, timer: 1.5 });
    expect(nearest(w)).toMatchObject({ x: 100, kind: [-1, 0], a: 0.5, b: -1.5 });
    w.eyes.push({ id: 900, boss: 1, pos: { x: x + 50, y }, life: 5, dead: false });
    expect(nearest(w)).toMatchObject({ x: 50, kind: [-1, 0], a: 2 });
  });

  it('gives the real ammunition, cooldowns and powers', () => {
    const w = field();
    const { arsenal } = w.run;
    const ego = (): number[] => extractWorldObservation(w).ego;
    expect(ego()[11]).toBe(0);
    Object.assign(arsenal, { blaster: true, capacity: 20, bullets: 5, cooldown: 0.25, alienLaser: true, energy: 30, energyCapacity: 60 });
    Object.assign(w.powers.shield, { status: 'cooldown', remaining: 20 });
    expect([ego()[7], ego()[8], ego()[9], ego()[11]]).toEqual([0, 0.25, 1, 0.25]);
    expect([status(w, 'gun'), status(w, 'beamEnergy'), status(w, 'shieldReady')]).toEqual([1, 0.5, 0]);
    Object.assign(w.powers.shield, { status: 'ready', remaining: 0 });
    expect([ego()[7], ego()[9], status(w, 'shieldReady')]).toEqual([1, 0, 1]);
  });

  it('names the mission of a Survival level', () => {
    const w = newWorld({ mode: 'endless' });
    const missions = STATUS.filter((key) => key.startsWith('mission.') && status(w, key) === 1);
    expect(missions).toEqual([`mission.${w.run.plan.mission?.id ?? 'none'}`]);
  });
});
