/** Builds the scenes of the game from their nodes in the page. */
import type { VisualStyleId } from '../../../shared/visual-styles.ts';
import { byId } from '../ui/dom.ts';
import { FilmShelf } from './film-shelf.ts';
import { SceneDirector } from './scene-director.ts';
import { ScenePlayer } from './scene-player.ts';

export interface SceneSetup {
  readonly style: () => VisualStyleId;
  readonly enabled: () => boolean;
}

export function createScenes({ style, enabled }: SceneSetup): SceneDirector {
  const films = new FilmShelf();
  const player = new ScenePlayer({
    root: byId('scene', HTMLElement),
    screen: byId('scene-screen', HTMLElement),
    kicker: byId('scene-kicker', HTMLElement),
    title: byId('scene-title', HTMLElement),
    sub: byId('scene-sub', HTMLElement),
    skip: byId('scene-skip', HTMLButtonElement),
    films,
    style,
  });
  return new SceneDirector({ player, films, enabled, filmed: () => style() === 'futuristic' });
}
