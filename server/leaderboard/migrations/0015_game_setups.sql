-- Ship setups that admins saved for the game (shared/game-setup.ts). The newest row is in use; rows are
-- never changed, so an older one can come back as a new row. A NULL setup is the one in the game's own files.
CREATE TABLE game_setups (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  setup_json    TEXT,
  restored_from INTEGER,
  created_by    TEXT REFERENCES users (id),
  created_at    INTEGER NOT NULL
);
