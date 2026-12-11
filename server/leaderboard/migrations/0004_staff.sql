-- Staff second factor and ban lookups (docs/accounts-design.md, phase D).
-- A session records when it passed the second factor; staff routes need it.
ALTER TABLE sessions ADD COLUMN mfa_at INTEGER;

-- TOTP enrolment (decision 6). The secret is encrypted with the MFA_KEY
-- Worker secret (AES-GCM); last_step blocks replaying a code.
CREATE TABLE staff_mfa (
  user_id       TEXT PRIMARY KEY REFERENCES users (id),
  secret_enc    TEXT NOT NULL,
  confirmed_at  INTEGER,
  last_step     INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL
);

-- One-time recovery codes, stored as SHA-256 hashes.
CREATE TABLE mfa_recovery (
  user_id    TEXT NOT NULL REFERENCES users (id),
  code_hash  TEXT NOT NULL,
  used_at    INTEGER,
  PRIMARY KEY (user_id, code_hash)
);

CREATE INDEX bans_user ON bans (user_id, created_at);
CREATE INDEX users_created ON users (created_at);
