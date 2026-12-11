-- Statistics, daily streak and achievements (docs/accounts-design.md,
-- Section 8, phase G). The stats, play_sessions, daily_logins and
-- user_achievements tables exist since 0003; this adds the index the
-- longest-session lookup needs.
CREATE INDEX IF NOT EXISTS play_sessions_user ON play_sessions (user_id, active_s);
