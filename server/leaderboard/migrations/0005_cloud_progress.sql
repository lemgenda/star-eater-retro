-- Cloud progress and autosaves (docs/accounts-design.md, phase E).
-- A run continued from a save is a new run: `credit_s` is the play time
-- the save already proved, added to the ticket's elapsed time when the
-- score is checked, and `loads` counts the saves loaded along the way.
ALTER TABLE runs ADD COLUMN credit_s INTEGER NOT NULL DEFAULT 0;
ALTER TABLE runs ADD COLUMN loads INTEGER NOT NULL DEFAULT 0;

-- The checked facts of each save, so continuing needs no parse of the
-- snapshot and the slot list shows level and score.
ALTER TABLE saves ADD COLUMN level INTEGER NOT NULL DEFAULT 1;
ALTER TABLE saves ADD COLUMN score INTEGER NOT NULL DEFAULT 0;
ALTER TABLE saves ADD COLUMN bosses INTEGER NOT NULL DEFAULT 0;
ALTER TABLE saves ADD COLUMN duration_s INTEGER NOT NULL DEFAULT 0;
ALTER TABLE saves ADD COLUMN continues INTEGER NOT NULL DEFAULT 0;
ALTER TABLE saves ADD COLUMN loads INTEGER NOT NULL DEFAULT 0;

CREATE INDEX runs_user ON runs (user_id);
