/** The scenes of the game: three for every boss, and three around a run. */
import { BOSS_IDS, type BossId } from '../config/schemas.ts';

/** A boss arrives, is nearly beaten, and falls. */
export const BOSS_MOMENTS = ['intro', 'defeat-intro', 'defeat'] as const;
export type BossMoment = (typeof BOSS_MOMENTS)[number];

const STORY_SCENE_IDS = ['main-intro', 'game-over', 'victory'] as const;

export type SceneId = (typeof STORY_SCENE_IDS)[number] | `${BossId}-${BossMoment}`;

export const bossScene = (boss: BossId, moment: BossMoment): SceneId => `${boss}-${moment}`;

export const SCENE_IDS: readonly SceneId[] = [
  ...STORY_SCENE_IDS,
  ...BOSS_IDS.flatMap((boss) => BOSS_MOMENTS.map((moment) => bossScene(boss, moment))),
];

/** Every scene lasts as long as its film. */
export const SCENE_SECONDS = 5.1;
