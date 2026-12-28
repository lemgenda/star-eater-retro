-- Difficulty settings of Survival that admins published (shared/difficulty-settings.ts). The newest row is in
-- use; rows are never changed, so an older one can come back as a new row. NULL settings are the game's own file.
CREATE TABLE difficulty_presets (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  settings_json TEXT,
  restored_from INTEGER,
  created_by    TEXT REFERENCES users (id),
  created_at    INTEGER NOT NULL
);
