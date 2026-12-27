-- What a Santa Adventure run may still report (docs/events/santa-season-2026.md, "Fair Play"). The
-- credits grow with the time in which the game reports, and no visit starts them anew.
-- `present_credit` is the most Presents the whole season can have so far; `life_credit` is how many
-- lives may still be found; `seen_at` is up to when both are counted.
ALTER TABLE santa_runs ADD COLUMN present_credit REAL NOT NULL DEFAULT 2;
ALTER TABLE santa_runs ADD COLUMN life_credit REAL NOT NULL DEFAULT 1;
ALTER TABLE santa_runs ADD COLUMN seen_at INTEGER NOT NULL DEFAULT 0;

-- The runs that are here keep what they have.
UPDATE santa_runs SET present_credit = presents + 2, seen_at = run_started_at;
