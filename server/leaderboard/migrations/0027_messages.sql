-- Role-targeted announcements and direct staff-to-player messages (shared/messages-contract.ts).
CREATE TABLE messages (
  id           TEXT PRIMARY KEY,
  kind         TEXT NOT NULL CHECK (kind IN ('announcement', 'direct')),
  target_roles TEXT, -- JSON array of roles for announcements; null means all signed-in roles
  target_ranks TEXT, -- JSON array of ranks for announcements; null means all signed-in ranks
  target_match TEXT NOT NULL DEFAULT 'all' CHECK (target_match IN ('all', 'any')),
  recipient_id TEXT REFERENCES users(id), -- set for direct messages only
  title_en     TEXT NOT NULL,
  body_en      TEXT NOT NULL,
  title_hr     TEXT NOT NULL,
  body_hr      TEXT NOT NULL,
  pinned       INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  publish_at   INTEGER, -- null publishes immediately; future ms hides until then
  expires_at   INTEGER,
  active       INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_by   TEXT REFERENCES users(id),
  created_at   INTEGER NOT NULL
);

CREATE INDEX messages_active ON messages (kind, active, publish_at, created_at);
CREATE INDEX messages_recipient ON messages (recipient_id, active, created_at);

CREATE TABLE message_reads (
  message_id TEXT NOT NULL REFERENCES messages(id),
  user_id    TEXT NOT NULL REFERENCES users(id),
  read_at    INTEGER NOT NULL,
  PRIMARY KEY (message_id, user_id)
);

CREATE INDEX message_reads_user ON message_reads (user_id, read_at);
