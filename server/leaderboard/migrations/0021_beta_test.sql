-- Applications for the beta test (shared/beta-contract.ts), one per email address.
CREATE TABLE beta_applications (
  id              TEXT PRIMARY KEY,
  email_hash      TEXT NOT NULL UNIQUE,
  email           TEXT NOT NULL,
  nickname        TEXT NOT NULL COLLATE NOCASE,
  age_group       TEXT NOT NULL,
  gender          TEXT,
  answers_json    TEXT NOT NULL,
  status          TEXT NOT NULL DEFAULT 'unconfirmed'
                  CHECK (status IN ('unconfirmed', 'new', 'waiting', 'accepted', 'rejected')),
  token_hash      TEXT NOT NULL,          -- of the link in the latest email
  consent_version TEXT NOT NULL,
  created_at      INTEGER NOT NULL,
  confirmed_at    INTEGER,
  decided_at      INTEGER,
  mailed_at       INTEGER                 -- when the email with the decision went out
);

CREATE INDEX beta_applications_status ON beta_applications (status, confirmed_at);
CREATE UNIQUE INDEX beta_applications_token ON beta_applications (token_hash);

-- The role Beta Tester. A column of its own, because the CHECK of users.role cannot grow without rebuilding the table.
ALTER TABLE users ADD COLUMN tester_since INTEGER;
-- 1 while a player with an account has not yet seen in the game that they became a tester.
ALTER TABLE users ADD COLUMN tester_notice INTEGER NOT NULL DEFAULT 0;
