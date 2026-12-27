-- Pilot portraits (docs/implementation-plan.md, Section 3.2). `words` is the pilot drawn by lot, kept
-- so that it stays the same person in every style. `busy_until` holds the player's place while a
-- picture is made; `day` (UTC) and `made` count the new pilots.
CREATE TABLE pilots (
  user_id    TEXT PRIMARY KEY REFERENCES users (id),
  pilot_id   TEXT,
  words      TEXT,
  day        INTEGER NOT NULL DEFAULT 0,
  made       INTEGER NOT NULL DEFAULT 0,
  busy_until INTEGER NOT NULL DEFAULT 0
);

-- One picture per style; one that names an earlier pilot no longer counts.
CREATE TABLE pilot_pictures (
  user_id    TEXT NOT NULL REFERENCES users (id),
  style      TEXT NOT NULL,
  pilot_id   TEXT NOT NULL,
  picture_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, style)
);

-- The neurons spent on pictures each day (UTC), for the whole game.
CREATE TABLE portrait_days (
  day     INTEGER PRIMARY KEY,
  neurons INTEGER NOT NULL
);
