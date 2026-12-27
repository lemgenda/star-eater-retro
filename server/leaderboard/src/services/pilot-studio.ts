/**
 * The studio behind the pilot's portraits: Workers AI paints, the Images
 * binding turns the JPEG into a small WebP, and an R2 bucket keeps it. The
 * three are named by the few calls used here; worker.ts proves they fit.
 */
import type { PilotStudio } from '../env.ts';

const MODEL = '@cf/black-forest-labs/flux-1-schnell';
const STEPS = 4;
/** Every pixel counts in a tiny picture; a large one may be compressed. */
const TINY_PX = 64;
const quality = (px: number): number => (px <= TINY_PX ? 100 : 80);

interface Transformer {
  transform(options: { width: number; height: number; fit: 'cover' }): Transformer;
  output(options: { format: 'image/webp'; quality: number }): Promise<{ response(): Response }>;
}

interface ListPage {
  readonly objects: readonly { readonly key: string }[];
  readonly truncated: boolean;
  readonly cursor?: string;
}

export interface StudioBindings {
  readonly AI: { run(model: typeof MODEL, input: { prompt: string; steps: number }): Promise<{ image?: string }> };
  readonly IMAGES: { input(stream: ReadableStream<Uint8Array>): Transformer };
  readonly PORTRAITS: {
    put(key: string, value: ArrayBuffer, options: { httpMetadata: { contentType: string } }): Promise<unknown>;
    get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
    delete(keys: string | string[]): Promise<void>;
    list(options: { prefix: string; cursor?: string }): Promise<ListPage>;
  };
}

const keyOf = (userId: string, pictureId: string): string => `${userId}/${pictureId}.webp`;

export function pilotStudio({ AI, IMAGES, PORTRAITS }: StudioBindings): PilotStudio {
  return {
    async paint(prompt, px) {
      const { image } = await AI.run(MODEL, { prompt, steps: STEPS });
      if (image === undefined || image === '') throw new Error('The model returned no picture');
      const jpeg = Uint8Array.from(atob(image), (c) => c.charCodeAt(0));
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(jpeg);
          controller.close();
        },
      });
      const result = await IMAGES.input(stream)
        .transform({ width: px, height: px, fit: 'cover' })
        .output({ format: 'image/webp', quality: quality(px) });
      return result.response().arrayBuffer();
    },
    async keep(userId, pictureId, picture) {
      await PORTRAITS.put(keyOf(userId, pictureId), picture, { httpMetadata: { contentType: 'image/webp' } });
    },
    async read(userId, pictureId) {
      return (await PORTRAITS.get(keyOf(userId, pictureId)))?.arrayBuffer() ?? null;
    },
    async remove(userId, pictureId) {
      await PORTRAITS.delete(keyOf(userId, pictureId));
    },
    async clear(userId, except) {
      const spared = except === null ? null : keyOf(userId, except);
      let cursor: string | undefined;
      do {
        const page: ListPage = await PORTRAITS.list({ prefix: `${userId}/`, ...(cursor === undefined ? {} : { cursor }) });
        const keys = page.objects.map((o) => o.key).filter((key) => key !== spared);
        if (keys.length > 0) await PORTRAITS.delete(keys);
        cursor = page.truncated ? page.cursor : undefined;
      } while (cursor !== undefined);
    },
  };
}
