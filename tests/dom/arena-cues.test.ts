/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from 'vitest';
import { connectAudio } from '../../js/modules/audio/audio-director.ts';
import { spawnCollectable } from '../../js/modules/collectables/collectable-effects.ts';
import { EventBus } from '../../js/modules/core/event-bus.ts';
import { drawSurviveRing, drawFlyers, drawRareMarkers, edgeMark, MARKER_SHAPE, surviveShare, flyerPos, outline } from '../../js/modules/render/arena-cues.ts';
import { Effects, FLY_TIME } from '../../js/modules/render/effects.ts';
import type { GameEvents } from '../../js/modules/world/events.ts';
import { installCanvas, loadIndexHtml, RecordingAudio } from '../helpers/dom-doubles.ts';
import { config, newWorld, runUntil } from '../helpers/world.ts';

const cfg = config();
const { width: W, height: H } = cfg.rules.arena;

describe('rare pickup cue', () => {
  it('chimes when a rare kind appears, not for others', () => {
    const audio = new RecordingAudio();
    const events = new EventBus<GameEvents>();
    connectAudio(events, audio, { endlessStartLevel: 76, rareCue: cfg.rules.collectables.rareCue });
    events.emit('collectable:spawned', { id: 1, kind: 'goldStar' });
    events.emit('collectable:spawned', { id: 2, kind: 'redRocket' });
    expect(audio.sounds).toEqual(['collectable-rare']);
  });

  it('marks the nearest arena edge, pointing inward', () => {
    expect(edgeMark({ x: 600, y: 20 }, W, H)).toEqual({ at: { x: 600, y: 0 }, angle: Math.PI / 2 });
    expect(edgeMark({ x: 600, y: H - 5 }, W, H).at).toEqual({ x: 600, y: H });
    expect(edgeMark({ x: 10, y: 300 }, W, H)).toEqual({ at: { x: 0, y: 300 }, angle: 0 });
    expect(edgeMark({ x: W - 10, y: 300 }, W, H).angle).toBe(Math.PI);
  });

  // Beta report of 2026-12-31: a marker cut off by the edge looked like a pickup outside the field.
  it('lies whole inside the field, as an arrowhead that is open at the back', () => {
    for (const [x] of MARKER_SHAPE) expect(x).toBeGreaterThan(2);
    const back = MARKER_SHAPE.filter(([, y]) => y === 0).map(([x]) => x);
    expect(back).toHaveLength(2);
    expect(Math.min(...back)).toBeGreaterThan(Math.min(...MARKER_SHAPE.map(([x]) => x)));
  });

  it('draws a marker for each rare pickup on the field, lit with Reduce motion', () => {
    loadIndexHtml();
    const rec = installCanvas();
    const ctx = rec.context;
    const world = newWorld();
    spawnCollectable(world, 'goldStar', { x: 300, y: 300 });
    drawRareMarkers(ctx, world, 0, false);
    expect(rec.calls.filter((c) => c === 'closePath')).toHaveLength(0);
    spawnCollectable(world, 'blueStar', { x: 300, y: 300 });
    drawRareMarkers(ctx, world, 0, false);
    expect(rec.calls.filter((c) => c === 'closePath')).toHaveLength(1);
    // The off half of the blink draws nothing, unless motion is reduced.
    drawRareMarkers(ctx, world, 0.3, false);
    expect(rec.calls.filter((c) => c === 'closePath')).toHaveLength(1);
    drawRareMarkers(ctx, world, 0.3, true);
    expect(rec.calls.filter((c) => c === 'closePath')).toHaveLength(2);
  });
});

describe('survival ring', () => {
  it('fills with the time survived, only in a survival mission in play', () => {
    expect(surviveShare(newWorld())).toBeNull();
    const world = newWorld({ mode: 'endless', invincible: true });
    runUntil(world, (w) => w.flow.phase === 'active', 10);
    expect(surviveShare(world)).toBeNull();
    world.run.plan = { ...world.run.plan, mission: { id: 'survive', goal: 60 } };
    world.run.sectorTime = 15;
    expect(surviveShare(world)).toBeCloseTo(0.25);
  });

  it('follows the arena outline clockwise from the top centre', () => {
    expect(outline(0, W, H)).toHaveLength(2);
    const quarter = outline(0.25, W, H).at(-1);
    const inset = 3;
    const perimeter = 2 * (W - 2 * inset) + 2 * (H - 2 * inset);
    // A quarter of the way: past the top-right corner, down the right edge.
    expect(quarter?.x).toBe(W - inset);
    expect(quarter?.y).toBeCloseTo(inset + perimeter / 4 - (W - 2 * inset) / 2);
    const whole = outline(1, W, H);
    expect(whole.at(-1)).toEqual(whole[0]);
  });

  it('strokes the ring only once some time is survived', () => {
    loadIndexHtml();
    const rec = installCanvas();
    const world = newWorld({ mode: 'endless', invincible: true });
    runUntil(world, (w) => w.flow.phase === 'active', 10);
    world.run.plan = { ...world.run.plan, mission: { id: 'survive', goal: 60 } };
    world.run.sectorTime = 0;
    drawSurviveRing(rec.context, world, W, H);
    expect(rec.calls).not.toContain('stroke');
    world.run.sectorTime = 30;
    drawSurviveRing(rec.context, world, W, H);
    expect(rec.calls).toContain('stroke');
  });
});

describe('clear sweep flight', () => {
  const sweep = { kind: 'redRocket', score: 0, combo: 0, pos: { x: 100, y: 100 }, swept: true } as const;

  it('flies a swept pickup to the ship and bursts there', () => {
    const fx = new Effects();
    const events = new EventBus<GameEvents>();
    const ship = { x: 600, y: 400 };
    fx.connect(events, () => ship);
    events.emit('collectable:collected', sweep);
    expect(fx.flyers).toHaveLength(1);
    expect(fx.particles).toHaveLength(0);
    const flyer = fx.flyers[0];
    if (flyer === undefined) throw new Error('no flyer');
    expect(flyerPos(flyer, ship)).toEqual({ x: 100, y: 100 });
    fx.update(FLY_TIME / 2);
    const mid = flyerPos(flyer, ship);
    expect(mid.x).toBeGreaterThan(100);
    expect(mid.x).toBeLessThan(600);
    fx.update(FLY_TIME / 2 + 0.01);
    expect(fx.flyers).toHaveLength(0);
    expect(fx.particles.length).toBeGreaterThan(0);
    expect(fx.particles.every((p) => Math.hypot(p.x - ship.x, p.y - ship.y) < 20)).toBe(true);
  });

  it('bursts at the ship at once with Reduce motion', () => {
    const fx = new Effects();
    fx.reducedMotion = true;
    const events = new EventBus<GameEvents>();
    fx.connect(events, () => ({ x: 600, y: 400 }));
    events.emit('collectable:collected', { ...sweep, score: 5 });
    expect(fx.flyers).toHaveLength(0);
    expect(fx.particles.length).toBeGreaterThan(0);
    expect(fx.popups[0]?.text).toBe('+5');
  });

  it('draws each flyer', () => {
    loadIndexHtml();
    const rec = installCanvas();
    drawFlyers(rec.context, [{ from: { x: 0, y: 0 }, color: '#fff', life: FLY_TIME, max: FLY_TIME }], { x: 10, y: 10 });
    expect(rec.calls).toContain('fillRect');
  });
});
