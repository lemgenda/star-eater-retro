/** The music builds up as the goal of a level comes closer. */
import { describe, expect, it } from 'vitest';
import musicJson from '../../data/music.json' with { type: 'json' };
import { LevelMusic } from '../../js/modules/audio/level-music.ts';
import { levelProgress } from '../../js/modules/endless/mission-flow.ts';
import { BOSS_IDS } from '../../js/modules/config/schemas.ts';
import { startLevel } from '../../js/modules/progression/level-flow.ts';
import type { World } from '../../js/modules/world/types.ts';
import { RecordingAudio } from '../helpers/dom-doubles.ts';
import { config, newWorld } from '../helpers/world.ts';

const goal = config().rules.levelFlow.goal;
const [second, third] = musicJson.buildUp;

function listen(): { heard: readonly number[]; smooth: readonly unknown[]; follow: (world: World) => void } {
  const audio = new RecordingAudio();
  const music = new LevelMusic(audio);
  return {
    heard: audio.intensity,
    smooth: audio.smooth,
    follow: (world) => {
      music.follow(world);
    },
  };
}

/** A Survival level against three bosses. */
function threeBosses(): World {
  const world = newWorld({ mode: 'endless', startLevel: 76 });
  world.run.plan = { ...world.run.plan, kind: 'endlessBoss', bosses: BOSS_IDS.slice(0, 3), mission: { id: 'bosses', goal: 3 } };
  startLevel(world);
  return world;
}
const [first, next, last] = BOSS_IDS.map((id) => `boss.${id}`);

describe('music of a level', () => {
  it('adds a layer at each share of the stars, and speaks up only on a change', () => {
    const world = newWorld();
    const { heard, follow } = listen();
    for (let stars = 0; stars <= goal; stars++) {
      world.run.progress = stars;
      follow(world);
      follow(world);
      const share = stars / goal;
      expect(heard.at(-1), String(stars)).toBe(share >= (third ?? 1) ? 2 : share >= (second ?? 1) ? 1 : 0);
    }
    expect(heard).toEqual([0, 1, 2]);
  });

  it('starts every level and every run calm', () => {
    const world = newWorld();
    const { heard, follow } = listen();
    world.run.progress = goal;
    follow(world);
    world.run.level += 1;
    world.run.progress = 0;
    follow(world);
    follow(newWorld());
    expect(heard).toEqual([2, 0, 0]);
  });

  it('follows the time of a survival mission and the kills of the others', () => {
    const world = newWorld();
    world.run.plan = { ...world.run.plan, mission: { id: 'survive', goal: 60 } };
    world.run.sectorTime = 45;
    expect(levelProgress(world)).toBe(0.75);
    world.run.sectorTime = 90;
    expect(levelProgress(world)).toBe(1);
    world.run.plan = { ...world.run.plan, mission: { id: 'killAll', goal: 20 } };
    world.run.progress = 5;
    expect(levelProgress(world)).toBe(0.25);
  });

  it('follows the phases of a boss, and starts calm when the level is tried again', () => {
    const world = newWorld({ startLevel: 15 });
    const { heard, smooth, follow } = listen();
    follow(world);
    expect(levelProgress(world)).toBeNull();
    for (const phase of [2, 2, 3] as const) {
      const [boss] = world.bosses;
      if (boss !== undefined) boss.phase = phase;
      follow(world);
    }
    expect(heard).toEqual([0, 1, 2]);
    startLevel(world);
    follow(world);
    expect(heard).toEqual([0, 1, 2, 0]);
    expect(smooth).toEqual([]);
  });

  it('gives several bosses their turns, each at its own phase', () => {
    const world = threeBosses();
    const { heard, smooth, follow } = listen();
    follow(world);
    expect(smooth).toEqual([]);
    const second = world.bosses[1];
    if (second === undefined) throw new Error('expected a second boss');
    second.phase = 2;
    follow(world);
    expect(heard).toEqual([0]);
    for (const turn of [1, 2, 3]) {
      world.time += musicJson.bossTurn;
      follow(world);
      expect(smooth).toHaveLength(turn);
    }
    expect(smooth).toEqual([next, last, first]);
    expect(heard).toEqual([0, 1, 0, 0]);
  });

  it('moves on also when the fallen boss has left the field already', () => {
    const world = threeBosses();
    const { smooth, follow } = listen();
    follow(world);
    const [fallen] = world.bosses;
    if (fallen === undefined) throw new Error('expected a boss');
    // A slow frame sees neither the defeat nor the tick after it.
    fallen.defeated = true;
    world.bosses = world.bosses.slice(1);
    follow(world);
    expect(smooth).toEqual([next]);
  });

  it('moves on when the boss of the theme falls, and stays with the last one', () => {
    const world = threeBosses();
    const { smooth, follow } = listen();
    follow(world);
    const [a, b, c] = world.bosses;
    if (a === undefined || b === undefined || c === undefined) throw new Error('expected three bosses');
    b.defeated = true;
    follow(world);
    expect(smooth).toEqual([]);
    a.defeated = true;
    follow(world);
    expect(smooth).toEqual([last]);
    world.time += musicJson.bossTurn * 2;
    follow(world);
    expect(smooth).toEqual([last]);
    c.defeated = true;
    follow(world);
    expect(smooth).toEqual([last]);
  });

  it('builds up as mini bosses lose their hull together, for they have no phases', () => {
    const world = newWorld({ startLevel: 11 });
    const { heard, follow } = listen();
    follow(world);
    const [a, b] = world.bosses;
    if (a === undefined || b === undefined) throw new Error('expected two mini bosses');
    expect(heard).toEqual([0]);
    a.hp = a.maxHp * 0.5;
    follow(world);
    expect(heard).toEqual([0]);
    a.hp = 0;
    a.defeated = true;
    follow(world);
    // The first has left the field; its hull stays lost.
    world.bosses = [b];
    follow(world);
    expect(heard).toEqual([0, 1]);
    b.hp = b.maxHp * 0.5;
    follow(world);
    expect(heard).toEqual([0, 1, 2]);
    startLevel(world);
    follow(world);
    expect(heard).toEqual([0, 1, 2, 0]);
  });
});
