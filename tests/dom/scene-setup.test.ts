/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { VisualStyleId } from '../../shared/visual-styles.ts';
import { createScenes } from '../../js/modules/scenes/scene-setup.ts';
import { FilmShelf } from '../../js/modules/scenes/film-shelf.ts';
import { loadIndexHtml } from '../helpers/dom-doubles.ts';

beforeEach(() => {
  loadIndexHtml();
});

describe('the scenes of the game', () => {
  it('finds its nodes in the page and shows nothing while scenes are off', async () => {
    const scenes = createScenes({ style: () => 'futuristic', enabled: () => false });
    expect(await scenes.show('main-intro')).toBe(false);
    expect(scenes.busy).toBe(false);
  });

  it('fetches films only for Futuristic', () => {
    const prepare = vi.spyOn(FilmShelf.prototype, 'prepare').mockImplementation(() => undefined);
    let style: VisualStyleId = 'retro';
    const scenes = createScenes({ style: () => style, enabled: () => true });
    scenes.prepareIntro();
    expect(prepare).not.toHaveBeenCalled();
    style = 'futuristic';
    scenes.prepareIntro();
    expect(prepare).toHaveBeenCalledWith(['main-intro']);
    prepare.mockRestore();
  });
});
