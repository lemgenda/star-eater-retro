-- How the player's weapons look, as JSON (shared/weapon-loadout.ts).
-- NULL keeps the defaults: colours follow the decal, effects are the first of each list.
ALTER TABLE profiles ADD COLUMN weapon_colours TEXT;
ALTER TABLE profiles ADD COLUMN weapon_effects TEXT;
