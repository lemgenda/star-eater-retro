/** Run tickets: one per run, valid 24 h, submitted at most once. */
import * as z from 'zod';
import { TICKET_TTL_MS, type GameModeWire, type RunTicket } from '../../../../shared/leaderboard-contract.ts';
import type { Deps } from '../env.ts';
import { HttpError } from './http.ts';
import { runRowSchema, type RunRow } from './rows.ts';

export type { RunRow };

const issuedSchema = z.object({ issued_at: z.number().int() });

/** `userId` binds the run to its player; null for a campaign run, which needs no account. */
export async function issueTicket(deps: Deps, mode: GameModeWire, hash: string | null, userId: string | null, creditS = 0): Promise<RunTicket> {
  const runId = deps.uuid();
  const seed = deps.seed() >>> 0;
  const issuedAt = deps.now();
  await deps.db
    .prepare('INSERT INTO runs (id, seed, mode, issued_at, ip_hash, user_id, credit_s) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(runId, seed, mode, issuedAt, hash, userId, creditS)
    .run();
  return { runId, seed, mode, issuedAt, expiresAt: issuedAt + TICKET_TTL_MS };
}

/**
 * Loads an open, unexpired ticket or throws the matching HTTP error. The
 * ticket of an event counts only where `use` is 'any': its run has a board
 * and a save of its own.
 */
export async function openTicket(deps: Deps, runId: string, mode: GameModeWire, use: 'normal' | 'any' = 'normal'): Promise<RunRow> {
  const raw = await deps.db
    .prepare('SELECT id, seed, mode, issued_at, status, credit_s, loads, user_id, event FROM runs WHERE id = ?')
    .bind(runId)
    .first();
  const row = raw === null ? null : runRowSchema.parse(raw);
  if (row === null) throw new HttpError(404, 'ticketInvalid', 'Unknown run');
  if (row.status === 'submitted') throw new HttpError(409, 'ticketUsed', 'Run already submitted');
  if (row.status === 'expired' || deps.now() - row.issued_at > TICKET_TTL_MS) {
    throw new HttpError(410, 'ticketExpired', 'Run ticket expired');
  }
  if (row.mode !== mode) throw new HttpError(422, 'ticketInvalid', 'Mode does not match the ticket');
  if (use === 'normal' && row.event !== null) throw new HttpError(422, 'ticketInvalid', 'The run belongs to an event');
  return row;
}

/** Elapsed seconds since the ticket was issued plus the play time a loaded save proved: the ceiling for durationS. */
export const elapsedSeconds = (deps: Deps, row: RunRow): number => Math.floor((deps.now() - row.issued_at) / 1000) + row.credit_s;

/**
 * The part of `playedS` that the player's earlier Survival tickets can prove:
 * the time from each ticket to the next, a ticket's life at most.
 */
export async function provenPlay(deps: Deps, userId: string, playedS: number): Promise<number> {
  const { results } = await deps.db
    .prepare("SELECT issued_at FROM runs WHERE user_id = ? AND mode = 'endless' AND event IS NULL ORDER BY issued_at DESC LIMIT 500")
    .bind(userId)
    .all();
  let until = deps.now();
  let provenMs = 0;
  for (const { issued_at } of results.map((row) => issuedSchema.parse(row))) {
    provenMs += Math.min(TICKET_TTL_MS, until - issued_at);
    until = issued_at;
  }
  return Math.min(playedS, Math.floor(provenMs / 1000));
}

/** A run continued from a save: credited play time, loads so far, bound to its player. */
export async function issueResumeTicket(
  deps: Deps,
  mode: GameModeWire,
  userId: string,
  creditS: number,
  loads: number,
): Promise<RunTicket> {
  const runId = deps.uuid();
  const seed = deps.seed() >>> 0;
  const issuedAt = deps.now();
  await deps.db
    .prepare('INSERT INTO runs (id, seed, mode, issued_at, user_id, credit_s, loads) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(runId, seed, mode, issuedAt, userId, creditS, loads)
    .run();
  return { runId, seed, mode, issuedAt, expiresAt: issuedAt + TICKET_TTL_MS };
}

/** A visit to an event: bound to its player and marked, so it stays off the normal boards. */
export async function issueEventTicket(deps: Deps, mode: GameModeWire, userId: string, event: string): Promise<RunTicket> {
  const ticket = await issueResumeTicket(deps, mode, userId, 0, 0);
  await deps.db.prepare('UPDATE runs SET event = ? WHERE id = ?').bind(event, ticket.runId).run();
  return ticket;
}
