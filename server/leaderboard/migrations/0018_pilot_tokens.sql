-- The Pilot Change Token (docs/implementation-plan.md, Section 3.6): it pays for one new pilot and
-- at most one is kept. The default gives every account one, those that are here and those to come.
ALTER TABLE profiles ADD COLUMN pilot_tokens INTEGER NOT NULL DEFAULT 1 CHECK (pilot_tokens IN (0, 1));

-- Tokens gained per run, as for the Save and Load Tokens (0006).
ALTER TABLE runs ADD COLUMN pilot_gains INTEGER NOT NULL DEFAULT 0;
