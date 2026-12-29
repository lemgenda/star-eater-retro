/**
 * Pilot portraits (docs/implementation-plan.md, Section 3.2). The player
 * asks for a new pilot, which costs a Pilot Change Token, or for the present one
 * in the style on show, and can never send words for the picture. A failed
 * picture costs neither the try nor the token.
 */
import { canUseStyle } from '../../../../shared/accounts-contract.ts';
import { PORTRAIT_PX, portraitRequestSchema, type PilotStatus } from '../../../../shared/pilot-contract.ts';
import type { VisualStyleId } from '../../../../shared/visual-styles.ts';
import { drawPilot, portraitPrompt, type PilotAbout } from '../accounts/pilot-words.ts';
import {
  claimStudio,
  getPilot,
  leaveStudio,
  neuronsLeft,
  ownsPicture,
  secondsToNextDay,
  spendNeurons,
  storePicture,
  storePilot,
  type Pilot,
} from '../accounts/pilots.ts';
import { getProfileRow } from '../accounts/profiles.ts';
import { tokensOf } from '../accounts/tokens.ts';
import type { PilotStudio } from '../env.ts';
import { HttpError, json } from '../services/http.ts';
import { log } from '../services/log.ts';
import { parse, requireUser, tierOfUser, type AuthContext } from './account-context.ts';

async function statusOf(ctx: AuthContext, userId: string): Promise<PilotStatus> {
  const now = ctx.deps.now();
  const { pilot, left, pictures } = await getPilot(ctx.deps.db, userId, now);
  const { pilot: tokens } = await tokensOf(ctx.deps.db, userId);
  return { ready: ctx.deps.studio !== null && (await neuronsLeft(ctx.deps.db, now)), left, tokens, pilot: pilot !== null, pictures };
}

/** GET /me/avatar */
export async function getPilotStatus(ctx: AuthContext): Promise<Response> {
  const { user } = await requireUser(ctx);
  return json(await statusOf(ctx, user.id));
}

/** Paint and keep one picture; every failure of the services behind it reads as "not available now". */
async function paint(studio: PilotStudio, userId: string, pictureId: string, words: string, style: VisualStyleId): Promise<void> {
  try {
    await studio.keep(userId, pictureId, await studio.paint(portraitPrompt(words, style), PORTRAIT_PX[style]));
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    log('error', 'pilots.paintFailed', { style, error: error.message });
    throw new HttpError(503, 'unavailable', 'The picture could not be made');
  }
}

/** Old pictures that stay behind are taken away with the next pilot, or with the account. */
async function clearOld(studio: PilotStudio, userId: string, pictureId: string): Promise<void> {
  try {
    await studio.clear(userId, pictureId);
  } catch (error) {
    if (!(error instanceof Error)) throw error;
    log('error', 'pilots.clearFailed', { error: error.message });
  }
}

interface Order {
  /** The pilot to paint; throws when the player may not have it. */
  readonly choose: (record: Awaited<ReturnType<typeof getPilot>>, style: VisualStyleId, userId: string) => Pilot | null | Promise<Pilot | null>;
  readonly isNew: boolean;
}

async function order(ctx: AuthContext, { choose, isNew }: Order): Promise<Response> {
  const { user } = await requireUser(ctx);
  const { style } = await parse(ctx.request, portraitRequestSchema);
  if (!canUseStyle(tierOfUser(user), style)) throw new HttpError(403, 'forbidden', 'That style needs a higher tier');
  const { db, studio } = ctx.deps;
  if (studio === null) throw new HttpError(503, 'unavailable', 'Portraits are not set up');
  if (isNew && (await tokensOf(db, user.id)).pilot === 0) throw new HttpError(409, 'noToken', 'No Pilot Change Token');
  const now = ctx.deps.now();
  const claim = await claimStudio(db, user.id, now);
  if (claim === null) throw new HttpError(409, 'conflict', 'A picture is being made');
  try {
    const pilot = await choose(await getPilot(db, user.id, now), style, user.id);
    if (pilot !== null) {
      if (!(await spendNeurons(db, now))) throw new HttpError(503, 'unavailable', 'No pictures left today', secondsToNextDay(now));
      const pictureId = ctx.deps.uuid();
      await paint(studio, user.id, pictureId, pilot.words, style);
      const filed =
        (!isNew || (await storePilot(db, user.id, claim, pilot, now))) &&
        (await storePicture(db, user.id, claim, { id: pictureId, style, pilotId: pilot.id }, now));
      if (!filed) {
        await studio.remove(user.id, pictureId);
        throw new HttpError(409, 'conflict', 'The picture came too late');
      }
      if (isNew) await clearOld(studio, user.id, pictureId);
    }
  } finally {
    await leaveStudio(db, user.id, claim);
  }
  return json(await statusOf(ctx, user.id));
}

/** Age group and gender for the picture, only while the player wants them in it. */
async function aboutOf(ctx: AuthContext, userId: string): Promise<PilotAbout | undefined> {
  const row = await getProfileRow(ctx.deps.db, userId);
  return row?.portrait_about === 1 ? { ageGroup: row.age_group, gender: row.gender } : undefined;
}

/** POST /me/avatar: a new pilot, drawn by lot, in the style on show, for a Pilot Change Token. */
export function newPilot(ctx: AuthContext): Promise<Response> {
  return order(ctx, {
    isNew: true,
    choose: async ({ left }, _style, userId) => {
      if (left === 0) throw new HttpError(429, 'rateLimited', 'No new pilots left today', secondsToNextDay(ctx.deps.now()));
      return { id: ctx.deps.uuid(), words: drawPilot(ctx.deps.seed(), await aboutOf(ctx, userId)) };
    },
  });
}

/** POST /me/avatar/pictures: the present pilot in another style; one that is there already is not made again. */
export function addPicture(ctx: AuthContext): Promise<Response> {
  return order(ctx, {
    isNew: false,
    choose: ({ pilot, pictures }, style) => {
      if (pilot === null) throw new HttpError(404, 'notFound', 'No pilot yet');
      return pictures[style] === undefined ? pilot : null;
    },
  });
}

/** A picture that is this player's own; any other id is not found. */
export async function pictureOf(ctx: AuthContext, userId: string, id: string, cache: string): Promise<Response> {
  const picture = (await ownsPicture(ctx.deps.db, userId, id)) ? ((await ctx.deps.studio?.read(userId, id)) ?? null) : null;
  if (picture === null) throw new HttpError(404, 'notFound', 'No such picture');
  return new Response(picture, { headers: { 'content-type': 'image/webp', 'cache-control': cache, 'x-content-type-options': 'nosniff' } });
}

/** GET /me/avatar/pictures/:id: the player's own picture. Its address never shows another one, so it may be kept. */
export async function getPicture(ctx: AuthContext): Promise<Response> {
  const { user } = await requireUser(ctx);
  return pictureOf(ctx, user.id, ctx.params[0] ?? '', 'private, max-age=31536000, immutable');
}
