/**
 * The versions of something admins publish for every player: the ship setup
 * (shared/game-setup.ts) and the difficulty of Survival
 * (shared/difficulty-settings.ts). Newest first; the first is in use.
 */
import * as z from 'zod';

export const versionListSchema = z.object({
  versions: z.array(
    z.object({
      id: z.int(),
      by: z.string().nullable(),
      createdAt: z.int(),
      /** The version this one brought back. */
      restoredFrom: z.int().nullable(),
      /** The game's own files. */
      original: z.boolean(),
    }),
  ),
});
export type SavedVersion = z.infer<typeof versionListSchema>['versions'][number];
