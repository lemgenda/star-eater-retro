/**
 * Decides which scene plays when. While one plays the game stands still: the
 * loop asks `busy` before every step. Scenes that fall together follow each
 * other. With scenes off, or when one cannot be shown, the short boss scene of
 * the arena (`ui/cutscene.ts`) stays in its place.
 */
import { BOSS_IDS, type BossId } from '../config/schemas.ts';
import { detach } from '../core/detach.ts';
import { bossForLevel, campaignEnd, isEndlessBossLevel } from '../progression/level-planner.ts';
import { sceneFor, sceneText, type Scene } from '../ui/cutscene.ts';
import { t } from '../ui/i18n.ts';
import type { World } from '../world/types.ts';
import type { FilmShelf } from './film-shelf.ts';
import { BOSS_MOMENTS, bossScene, type BossMoment, type SceneId } from './scene-ids.ts';
import type { SceneCaption, ScenePlayer } from './scene-player.ts';

export interface SceneDirectorOptions {
  readonly player: Pick<ScenePlayer, 'play' | 'press' | 'skip'>;
  readonly films: Pick<FilmShelf, 'prepare'>;
  /** The player wants scenes and motion is not reduced. */
  enabled(): boolean;
  /** Futuristic shows films, which are fetched ahead. */
  filmed(): boolean;
}

/** The films a level may need: its own bosses, and the arrivals on the next level. */
export function filmsAhead(world: World): SceneId[] {
  const { config, run } = world;
  const bosses = run.plan.kind === 'normal' || run.plan.kind === 'miniBoss' ? [] : run.plan.bosses;
  const scenes: SceneId[] = ['game-over', ...bosses.flatMap((boss) => BOSS_MOMENTS.map((moment) => bossScene(boss, moment)))];
  const next = run.level + 1;
  if (run.mode === 'campaign') {
    const boss = bossForLevel(config, next);
    if (boss !== null) scenes.push(bossScene(boss, 'intro'));
    if (run.level >= campaignEnd(config)) scenes.push('victory');
  } else if (isEndlessBossLevel(config, next)) {
    // Survival draws its bosses when the level starts.
    scenes.push(...BOSS_IDS.map((boss) => bossScene(boss, 'intro')));
  }
  return scenes;
}

function caption(world: World, boss: BossId, moment: BossMoment): SceneCaption {
  // Each boss has scenes of its own, so its name stands alone also beside others.
  const title = t(`boss.${boss}`);
  return moment === 'defeat-intro' ? { kicker: t('scene.lastStand'), title, sub: '' } : { ...sceneText(world, moment), title };
}

export class SceneDirector {
  readonly #o: SceneDirectorOptions;
  #waiting = 0;
  #line: Promise<unknown> = Promise.resolve();
  /** The short scenes of this level that a full scene has replaced. */
  readonly #replaced = new Set<Scene>();
  /** Bosses whose last stand was announced. */
  readonly #lastStands = new Set<BossId>();
  #running = false;
  /** Skipping stops everything that waits, too. */
  #skipped = false;

  constructor(options: SceneDirectorOptions) {
    this.#o = options;
  }

  get busy(): boolean {
    return this.#waiting > 0;
  }

  /** Whether the short boss scene must not show now. */
  covers(world: World | null): boolean {
    return this.busy || this.#replaced.has(sceneFor(world));
  }

  /** Fetch the film that opens a new game. */
  prepareIntro(): void {
    if (!this.#running && this.#o.enabled() && this.#o.filmed()) this.#o.films.prepare(['main-intro']);
  }

  /** Play a scene after the ones that wait; settles at once when scenes are off. */
  show(id: SceneId, text: SceneCaption | null = null): Promise<boolean> {
    if (!this.#o.enabled()) return Promise.resolve(false);
    this.#waiting += 1;
    const shown = this.#line.then(async () => {
      try {
        return this.#skipped || await this.#o.player.play(id, text, () => this.#waiting > 1 && !this.#skipped);
      } finally {
        this.#waiting -= 1;
        if (this.#waiting === 0) this.#skipped = false;
      }
    });
    this.#line = shown;
    return shown;
  }

  /** A gamepad button: like any key. */
  press(): void {
    this.#o.player.press();
  }

  /** End the scene and the ones that wait: the window lost the focus. */
  skipAll(): void {
    if (!this.busy) return;
    this.#skipped = true;
    this.#o.player.skip();
  }

  /** Follow the bosses of a run; returns the way to stop. */
  attach(world: World): () => void {
    this.#running = true;
    this.#replaced.clear();
    this.#lastStands.clear();
    const play = (boss: BossId, moment: BossMoment): void => {
      detach(this.show(bossScene(boss, moment), caption(world, boss, moment)).then((shown) => {
        if (shown && moment !== 'defeat-intro') this.#replaced.add(moment);
      }), 'scene.showRejected');
    };
    const offs = [
      world.events.on('boss:intro', ({ boss, skill }) => {
        this.#replaced.clear();
        // The mini bosses of the campaign have only the short scene of the arena.
        if (skill !== null) return;
        this.#lastStands.delete(boss);
        play(boss, 'intro');
      }),
      world.events.on('boss:critical', ({ boss }) => {
        this.#lastStands.add(boss);
        play(boss, 'defeat-intro');
      }),
      world.events.on('boss:defeated', ({ boss, skill }) => {
        if (skill !== null) return;
        // A blow that skipped the last stand: both scenes, one after the other.
        if (!this.#lastStands.delete(boss)) play(boss, 'defeat-intro');
        play(boss, 'defeat');
      }),
      world.events.on('level:started', () => {
        if (this.#o.enabled() && this.#o.filmed()) this.#o.films.prepare(filmsAhead(world));
      }),
    ];
    return () => {
      this.#running = false;
      for (const off of offs) off();
    };
  }
}
