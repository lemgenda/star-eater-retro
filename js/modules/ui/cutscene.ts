/**
 * Boss cutscene overlay. Which scene shows follows the flow phase each
 * frame, so a scene starts with its phase, ends with it, and freezes while
 * the game is paused; its words come from the bosses in the world. The
 * overlay is decoration (aria-hidden): the announcer already speaks boss
 * arrivals and rewards.
 */
import type { World } from '../world/types.ts';
import { setText } from './dom.ts';
import { t } from './i18n.ts';
import { bossNames, miniBossReward, skillNames } from './mini-boss-words.ts';

export type Scene = 'none' | 'intro' | 'defeat';

export function sceneFor(world: World | null): Scene {
  // LemNet has cards of its own (ui/lemnet/lemnet-panel.ts).
  const phase = world?.run.lemnet === null ? world.flow.phase : undefined;
  if (phase === 'bossIntro') return 'intro';
  if (phase === 'bossDefeat') return 'defeat';
  return 'none';
}

export interface SceneText {
  readonly kicker: string;
  readonly title: string;
  readonly sub: string;
}

/** The words for a scene: boss names, and on defeat the powers they unlock. */
export function sceneText(world: World, scene: Exclude<Scene, 'none'>): SceneText {
  // From the plan: bosses beaten earlier in the fight are no longer on the field.
  const names = bossNames(world);
  const mini = world.run.plan.kind === 'miniBoss';
  if (scene === 'intro') {
    return { kicker: t('scene.warning'), title: names, sub: mini ? skillNames(world) : t('scene.approach') };
  }
  if (mini) return { kicker: t('scene.destroyed'), title: names, sub: miniBossReward(world) };
  const rewards = world.bosses
    .filter((b) => !b.mini)
    .map((b) => {
      const ids = b.def.bonusReward === undefined ? [b.def.reward] : [b.def.reward, b.def.bonusReward];
      return t('announce.unlocked', { power: ids.map((id) => t(`reward.${id}`)).join(' + ') });
    });
  return { kicker: t('scene.destroyed'), title: names, sub: rewards.join(' ') };
}

export interface CutsceneNodes {
  readonly root: HTMLElement;
  readonly kicker: HTMLElement;
  readonly title: HTMLElement;
  readonly sub: HTMLElement;
}

export class Cutscene {
  readonly #nodes: CutsceneNodes;
  #title = '';

  constructor(nodes: CutsceneNodes) {
    this.#nodes = nodes;
  }

  /** Show the scene for this frame; `paused` freezes its animation. */
  sync(world: World | null, paused: boolean): void {
    const { root, kicker, title, sub } = this.#nodes;
    root.classList.toggle('is-paused', paused);
    const scene = sceneFor(world);
    if (world !== null && scene !== 'none') {
      const text = sceneText(world, scene);
      if (root.dataset['scene'] !== scene || text.title !== this.#title) {
        this.#title = text.title;
        setText(kicker, text.kicker);
        setText(title, text.title);
        setText(sub, text.sub);
        const flow = world.config.rules.levelFlow;
        root.style.setProperty('--scene-duration', `${String(scene === 'defeat' ? flow.bossDefeat : flow.bossIntro)}s`);
      }
    }
    root.dataset['scene'] = scene;
  }
}
