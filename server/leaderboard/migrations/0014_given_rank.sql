-- A rank that staff gave by hand (shared/pilot-rank.ts). NULL is the rank the player earned.
ALTER TABLE users ADD COLUMN given_rank TEXT CHECK (given_rank IN ('pilot', 'ace', 'elite', 'veteran'));
