/**
 * The films of the Futuristic scenes. A film is fetched ahead of its scene and
 * let go once it has played; the browser keeps the file.
 */
import { logger } from '../core/logger.ts';
import { assetId } from '../render/asset-id.ts';
import type { SceneId } from './scene-ids.ts';

const FILMS: ReadonlyMap<string, string> = new Map(
  Object.entries(import.meta.glob<string>('../../../assets/video/scenes/*.mp4', { query: '?url', import: 'default', eager: true }))
    .map(([path, url]) => [assetId(path), url]),
);

/** The name of a scene's film: `skullReaper-intro` is `skull-reaper-intro.mp4`. */
export const filmName = (id: SceneId): string => id.replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

function load(id: SceneId): HTMLVideoElement {
  const video = document.createElement('video');
  video.className = 'scene-picture';
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  // The skip button is the only control.
  video.disablePictureInPicture = true;
  video.src = FILMS.get(filmName(id)) ?? '';
  video.addEventListener('error', () => {
    logger.warning('scene.filmFailed', { scene: id, code: video.error?.code ?? 0 });
  });
  return video;
}

export class FilmShelf {
  readonly #ready = new Map<SceneId, HTMLVideoElement>();

  /** Fetch these films and let go of the others. */
  prepare(ids: readonly SceneId[]): void {
    for (const id of this.#ready.keys()) if (!ids.includes(id)) this.#ready.delete(id);
    for (const id of ids) if (!this.#ready.has(id)) this.#ready.set(id, load(id));
  }

  take(id: SceneId): HTMLVideoElement {
    const video = this.#ready.get(id) ?? load(id);
    this.#ready.delete(id);
    return video;
  }
}
