/**
 * Name tags with the sign of a rank (shared/pilot-rank.ts): the player's in
 * the HUD, the record holder's in front of the best score, and the sign alone
 * in front of the nickname in the profile. Beside it
 * stands the sign of the role. The styles draw them (css/components/hud-*.css,
 * role-icon.css); Retro paints them in pixels.
 */
import type { Role } from '../../../shared/roles.ts';
import type { PilotRank } from '../../../shared/pilot-rank.ts';
import { rankSign, stripes } from '../render/retro-hud-parts.ts';
import { ROLE_SIGN, roleSign } from '../render/retro-role-signs.ts';
import { byId, setText } from './dom.ts';

/** Rank and role of a player; a guest has no role. */
export interface Standing {
  readonly rank: PilotRank;
  readonly role: Role | null;
}

export function showPilotTag(name: string, { rank, role }: Standing): void {
  byId('hud-pilot-item', HTMLElement).dataset['rank'] = rank;
  markRole('hud-pilot-role', role);
  setText(byId('hud-pilot', HTMLElement), name);
}


/** Retro paints the signs of the instruments on the canvas of their row (render/retro-hud-layer.ts). */
function markRole(id: string, role: Role | null): void {
  const icon = byId(id, HTMLElement);
  if (role === null) delete icon.dataset['role'];
  else icon.dataset['role'] = role;
  const sign = icon.querySelector('canvas');
  if (sign === null || role === null) return;
  sign.width = ROLE_SIGN;
  sign.height = ROLE_SIGN;
  const ctx = sign.getContext('2d');
  if (ctx !== null) roleSign(ctx, role, ROLE_SIGN / 2, ROLE_SIGN / 2, 1);
}

/** The side of the Retro sign in canvas pixels. */
const SIGN = 28;

/** Paint the Retro sign of the rank that `tag` carries. */
function paintSign(tag: HTMLElement, sign: HTMLCanvasElement): void {
  sign.width = SIGN;
  sign.height = SIGN;
  const ctx = sign.getContext('2d');
  if (ctx === null) return;
  const { count, tone } = rankSign(tag);
  stripes(ctx, SIGN / 2, SIGN / 2, count, tone);
}

export function showProfileRank({ rank, role }: Standing): void {
  markRole('profile-role', role);
  const icon = byId('profile-rank', HTMLElement);
  icon.dataset['rank'] = rank;
  paintSign(icon, byId('profile-rank-sign', HTMLCanvasElement));
}

/** Null while there is no best score. */
export function showHolderTag(holder: { readonly name: string; readonly standing: Standing } | null): void {
  const tag = byId('best-holder', HTMLElement);
  tag.hidden = holder === null;
  if (holder === null) return;
  tag.dataset['rank'] = holder.standing.rank;
  markRole('best-holder-role', holder.standing.role);
  setText(byId('best-holder-name', HTMLElement), holder.name);
  paintSign(tag, byId('best-holder-sign', HTMLCanvasElement));
}
