-- Accounts, roles, saves and statistics (docs/accounts-design.md, Section 7).
-- Times are Unix milliseconds; secrets are stored only as SHA-256 hashes.
CREATE TABLE users (
  id               TEXT PRIMARY KEY,
  email_hash       TEXT NOT NULL UNIQUE,  -- SHA-256 of normalised email
  email            TEXT NOT NULL,         -- needed to send mail
  nickname         TEXT UNIQUE COLLATE NOCASE,
  password_hash    TEXT,                  -- KDF string, NULL until setup
  role             TEXT NOT NULL DEFAULT 'player'
                   CHECK (role IN ('player', 'moderator', 'admin')),
  status           TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'active', 'banned',
                                     'deleted')),
  endless_unlocked INTEGER NOT NULL DEFAULT 0,
  nickname_changed_at INTEGER,
  created_at       INTEGER NOT NULL,
  updated_at       INTEGER NOT NULL
);

CREATE TABLE consents (
  id          INTEGER PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id),
  kind        TEXT NOT NULL,   -- 'signup-link', 'terms', 'privacy'
  version     TEXT NOT NULL,
  granted_at  INTEGER NOT NULL,
  ip_hash     TEXT
);

CREATE TABLE email_tokens (
  token_hash  TEXT PRIMARY KEY,       -- SHA-256 of the link secret
  user_id     TEXT NOT NULL REFERENCES users (id),
  purpose     TEXT NOT NULL
              CHECK (purpose IN ('setup', 'login', 'reset',
                                 'email-change')),
  new_email   TEXT,
  expires_at  INTEGER NOT NULL,
  used_at     INTEGER
);

CREATE TABLE sessions (
  id_hash     TEXT PRIMARY KEY,       -- SHA-256 of the cookie value
  user_id     TEXT NOT NULL REFERENCES users (id),
  kind        TEXT NOT NULL CHECK (kind IN ('setup', 'full')),
  created_at  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL,
  user_agent  TEXT
);

CREATE TABLE profiles (
  user_id        TEXT PRIMARY KEY REFERENCES users (id),
  avatar_seed    INTEGER NOT NULL,
  country        TEXT,
  locale         TEXT CHECK (locale IN ('en', 'hr')),
  public         INTEGER NOT NULL DEFAULT 0,
  ship_base      TEXT,               -- palette id, Section 10
  ship_decal     TEXT,
  hangar_json    TEXT NOT NULL,      -- hangar profile v3 and later
  meta_json      TEXT NOT NULL,      -- campaign meta progress
  save_tokens    INTEGER NOT NULL DEFAULT 0
                 CHECK (save_tokens BETWEEN 0 AND 5),
  load_tokens    INTEGER NOT NULL DEFAULT 0
                 CHECK (load_tokens BETWEEN 0 AND 5),
  revision       INTEGER NOT NULL DEFAULT 0,
  updated_at     INTEGER NOT NULL
);

CREATE TABLE saves (
  user_id     TEXT NOT NULL REFERENCES users (id),
  slot        TEXT NOT NULL
              CHECK (slot IN ('auto-campaign', 'auto-endless',
                              'manual-1', 'manual-2', 'manual-3',
                              'manual-4', 'manual-5')),
  format      INTEGER NOT NULL,
  game_ver    TEXT NOT NULL,
  data_json   TEXT NOT NULL CHECK (length(data_json) <= 65536),
  revision    INTEGER NOT NULL,
  saved_at    INTEGER NOT NULL,
  PRIMARY KEY (user_id, slot)
);

CREATE TABLE stats (
  user_id  TEXT NOT NULL REFERENCES users (id),
  key      TEXT NOT NULL,            -- e.g. 'shots.starBlaster'
  value    INTEGER NOT NULL CHECK (value >= 0),
  PRIMARY KEY (user_id, key)
);

CREATE TABLE play_sessions (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id),
  started_at  INTEGER NOT NULL,
  active_s    INTEGER NOT NULL DEFAULT 0,
  ended_at    INTEGER
);

CREATE TABLE daily_logins (
  user_id      TEXT PRIMARY KEY REFERENCES users (id),
  last_day     TEXT NOT NULL,         -- 'YYYY-MM-DD' in the chosen zone
  streak       INTEGER NOT NULL,
  best_streak  INTEGER NOT NULL
);

CREATE TABLE user_achievements (
  user_id      TEXT NOT NULL REFERENCES users (id),
  achievement  TEXT NOT NULL,         -- id from data/achievements.json
  earned_at    INTEGER NOT NULL,
  showcased    INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, achievement)
);

CREATE TABLE bans (
  id          INTEGER PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users (id),
  reason      TEXT NOT NULL,
  by_user     TEXT NOT NULL REFERENCES users (id),
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER,                -- NULL: permanent
  lifted_at   INTEGER
);

CREATE TABLE audit_log (
  id          INTEGER PRIMARY KEY,
  actor_id    TEXT REFERENCES users (id),
  action      TEXT NOT NULL,          -- 'ban', 'reset-sent', 'role', ...
  target_id   TEXT,
  detail_json TEXT,
  created_at  INTEGER NOT NULL
);

-- A released nickname stays reserved for its old owner for 30 days.
CREATE TABLE nickname_reservations (
  nickname    TEXT PRIMARY KEY COLLATE NOCASE,
  user_id     TEXT NOT NULL REFERENCES users (id),
  until       INTEGER NOT NULL
);

-- Failed logins and email sends, for progressive delays and rate limits.
CREATE TABLE auth_attempts (
  id          INTEGER PRIMARY KEY,
  key_hash    TEXT NOT NULL,          -- hash of an email or an IP
  kind        TEXT NOT NULL CHECK (kind IN ('login-failed', 'email-sent')),
  at          INTEGER NOT NULL
);

CREATE INDEX auth_attempts_key ON auth_attempts (key_hash, kind, at);
CREATE INDEX sessions_expiry ON sessions (expires_at);
CREATE INDEX email_tokens_expiry ON email_tokens (expires_at);

ALTER TABLE runs ADD COLUMN user_id TEXT REFERENCES users (id);
ALTER TABLE scores ADD COLUMN user_id TEXT REFERENCES users (id);

CREATE INDEX sessions_user ON sessions (user_id);
CREATE INDEX email_tokens_user ON email_tokens (user_id, purpose);
CREATE INDEX play_sessions_user ON play_sessions (user_id, started_at);
CREATE INDEX scores_user ON scores (user_id, created_at);
CREATE INDEX audit_target ON audit_log (target_id, created_at);
