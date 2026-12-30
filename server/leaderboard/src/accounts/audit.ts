/**
 * Append-only audit log of staff and security actions (design Section 13).
 * Rows are never updated; retention deletes them after two years.
 */
import type { SqlDatabase } from '../env.ts';

export type AuditAction =
  | 'ban'
  | 'unban'
  | 'role-change'
  | 'rank-change'
  | 'token-gift'
  | 'status-change'
  | 'profile-view'
  | 'user-delete'
  | 'reset-sent'
  | 'score-hidden'
  | 'self-delete'
  | 'user-invite'
  | 'beta-accepted'
  | 'beta-waiting'
  | 'beta-rejected'
  | 'beta-ended'
  | 'tester-uploads'
  | 'score-shown'
  | 'mfa-enrolled'
  | 'mfa-cleared'
  | 'setup-saved'
  | 'setup-restored'
  | 'difficulty-saved'
  | 'difficulty-restored'
  | 'announcement-created'
  | 'message-sent'
  | 'message-archived';

export async function audit(
  db: SqlDatabase,
  actorId: string | null,
  action: AuditAction,
  targetId: string | null,
  now: number,
  detail: Readonly<Record<string, string | number | boolean>> | null = null,
): Promise<void> {
  await db
    .prepare('INSERT INTO audit_log (actor_id, action, target_id, detail_json, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(actorId, action, targetId, detail === null ? null : JSON.stringify(detail), now)
    .run();
}
