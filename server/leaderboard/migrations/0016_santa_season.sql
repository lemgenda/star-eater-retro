-- Santa Adventure (docs/events/santa-season-2026.md): one run per player and season, kept by the
-- server. `lives_day` is the day of the season the lives belong to; `run_*` anchor the check of
-- how many Presents the open visit can have collected.
CREATE TABLE santa_runs (
  season         TEXT NOT NULL,
  user_id        TEXT NOT NULL REFERENCES users (id),
  presents       INTEGER NOT NULL DEFAULT 0 CHECK (presents >= 0),
  presents_at    INTEGER,
  lives          INTEGER NOT NULL CHECK (lives BETWEEN 0 AND 9),
  lives_day      INTEGER NOT NULL,
  level          INTEGER NOT NULL DEFAULT 1,
  run_id         TEXT NOT NULL,
  run_started_at INTEGER NOT NULL,
  run_presents   INTEGER NOT NULL DEFAULT 0,
  format         INTEGER,
  game_ver       TEXT,
  data_json      TEXT CHECK (length(data_json) <= 65536),
  updated_at     INTEGER NOT NULL,
  PRIMARY KEY (season, user_id)
);
CREATE INDEX santa_board ON santa_runs (season, presents DESC, presents_at);

-- A ticket of an event never enters the normal boards or saves.
ALTER TABLE runs ADD COLUMN event TEXT;

-- The nickname token found in Santa Adventure; at most one is kept.
ALTER TABLE users ADD COLUMN nick_token INTEGER NOT NULL DEFAULT 0 CHECK (nick_token IN (0, 1));
