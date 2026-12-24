/**
 * Name tags with the sign of a rank (shared/pilot-rank.ts): the player's in
 * the HUD, and the record holder's in front of the best score. The styles draw
 * the sign (css/components/hud-*.css); Retro paints it in pixels.
 */
import type { PilotRank } from '../../../shared/pilot-rank.ts';
import { rankSign, stripes } from '../render/retro-hud-parts.ts';
import { byId, setText } from './dom.ts';

export function showPilotTag(name: string, rank: PilotRank): void {
  byId('hud-pilot-item', HTMLElement).dataset['rank'] = rank;
  setText(byId('hud-pilot', HTMLElement), name);
}

/** The side of the Retro sign in canvas pixels. */
const SIGN = 28;

/** Null while there is no best score. */
export function showHolderTag(holder: { readonly name: string; readonly rank: PilotRank } | null): void {
  const tag = byId('best-holder', HTMLElement);
  tag.hidden = holder === null;
  if (holder === null) return;
  tag.dataset['rank'] = holder.rank;
  setText(byId('best-holder-name', HTMLElement), holder.name);
  const sign = byId('best-holder-sign', HTMLCanvasElement);
  sign.width = SIGN;
  sign.height = SIGN;
  const ctx = sign.getContext('2d');
  if (ctx === null) return;
  const { count, tone } = rankSign(tag);
  stripes(ctx, SIGN / 2, SIGN / 2, count, tone);
}
