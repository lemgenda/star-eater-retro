-- Survival runs of players who have not finished the campaign start easier and have boards
-- of their own (shared/leaderboard-contract.ts). Scores from before stay where they are.
ALTER TABLE scores ADD COLUMN newcomer INTEGER NOT NULL DEFAULT 0 CHECK (newcomer IN (0, 1));
