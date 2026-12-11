-- Endless Mode ruleset 2 (shield and hull, sectors, weapons): scores from
-- the old lives-based Endless rules are not comparable, so each score
-- records the ruleset it was played under and Endless boards show only the
-- current one. Existing rows are ruleset 1.
ALTER TABLE scores ADD COLUMN ruleset INTEGER NOT NULL DEFAULT 1;

CREATE INDEX scores_board_ruleset ON scores (mode, assist, hidden, ruleset, score DESC, created_at);
