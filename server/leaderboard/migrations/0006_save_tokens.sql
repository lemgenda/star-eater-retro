-- Save and Load Tokens (docs/accounts-design.md, Section 6.2, phase F).
-- Tokens gained per run, so a run earns at most one of each kind per 190
-- seconds of play however often it reports a pickup.
ALTER TABLE runs ADD COLUMN save_gains INTEGER NOT NULL DEFAULT 0;
ALTER TABLE runs ADD COLUMN load_gains INTEGER NOT NULL DEFAULT 0;

-- A manual slot can hold a run of either mode, so each save records the
-- mode its run started in (the leaderboard mode). Autosaves imply it.
ALTER TABLE saves ADD COLUMN mode TEXT NOT NULL DEFAULT 'campaign'
  CHECK (mode IN ('campaign', 'endless'));
UPDATE saves SET mode = 'endless' WHERE slot = 'auto-endless';
