-- Age group and gender on the profile (shared/player-about.ts), both optional.
-- Other players see them only while the player shows the profile and these two.
ALTER TABLE profiles ADD COLUMN age_group TEXT;
ALTER TABLE profiles ADD COLUMN gender TEXT;
ALTER TABLE profiles ADD COLUMN show_about INTEGER NOT NULL DEFAULT 0 CHECK (show_about IN (0, 1));
-- 1: a new pilot portrait is drawn with them in place of the lot (accounts/pilot-words.ts).
ALTER TABLE profiles ADD COLUMN portrait_about INTEGER NOT NULL DEFAULT 0 CHECK (portrait_about IN (0, 1));
