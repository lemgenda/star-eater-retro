-- The selected fixed PNG design for the Futuristic player ship.
-- NULL keeps older profiles on the default white/gunmetal design.
ALTER TABLE profiles ADD COLUMN futuristic_design TEXT;
