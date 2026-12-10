-- Star Eater Retro shared leaderboard (guide 8.18).
CREATE TABLE runs (
  id         TEXT PRIMARY KEY,
  seed       INTEGER NOT NULL,
  mode       TEXT NOT NULL CHECK (mode IN ('campaign', 'endless')),
  issued_at  INTEGER NOT NULL,
  ip_hash    TEXT,
  status     TEXT NOT NULL DEFAULT 'open'
             CHECK (status IN ('open', 'submitted', 'expired'))
);

CREATE TABLE scores (
  id           INTEGER PRIMARY KEY,
  run_id       TEXT NOT NULL UNIQUE REFERENCES runs (id),
  name         TEXT NOT NULL,
  score        INTEGER NOT NULL CHECK (score >= 0),
  level        INTEGER NOT NULL CHECK (level >= 1),
  mode         TEXT NOT NULL CHECK (mode IN ('campaign', 'endless')),
  bosses       INTEGER NOT NULL,
  duration_s   INTEGER NOT NULL,
  assist       INTEGER NOT NULL DEFAULT 0,
  continues    INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  hidden       INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX scores_board ON scores (mode, assist, hidden, score DESC, created_at);
CREATE INDEX runs_rate ON runs (ip_hash, issued_at);
