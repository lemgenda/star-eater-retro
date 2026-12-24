-- The ship the player chose for Modern (shared/ship-designs.ts). NULL is the default ship.
ALTER TABLE profiles ADD COLUMN modern_design TEXT;
