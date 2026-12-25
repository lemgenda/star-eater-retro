/**
 * Pictures of the page that failed to load are asked for again, so a broken
 * connection does not leave empty boxes in the HUD for the rest of a run. The
 * art on the canvas has its own retry (`render/sprite-cache.ts`).
 */
import { logger } from '../core/logger.ts';
import { RetryWait } from '../core/retry-wait.ts';

/** Watches every `img` under `root`, also those added later. */
export function retryImages(root: Document, retry: RetryWait = new RetryWait()): void {
  const again = (image: HTMLImageElement): void => {
    const { src } = image;
    if (src === '') return;
    // Two pictures of one file fail together: that is one failure, and one wait.
    if (retry.ready(src)) retry.failed(src);
    logger.warning('page.imageFailed', { src });
    setTimeout(() => {
      // Another picture may have taken its place meanwhile.
      if (image.isConnected && image.src === src) image.src = src;
    }, retry.remaining(src));
  };
  // `error` and `load` of a picture do not bubble, but they can be captured.
  root.addEventListener('error', (event) => {
    if (event.target instanceof HTMLImageElement) again(event.target);
  }, true);
  root.addEventListener('load', (event) => {
    if (event.target instanceof HTMLImageElement) retry.succeeded(event.target.src);
  }, true);
  for (const image of root.images) if (image.complete && image.naturalWidth === 0) again(image);
}
