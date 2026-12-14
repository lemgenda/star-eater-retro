-- Presentation style (docs/accounts-design.md, Section 10; prompt pack
-- D-14): the signed-in player's chosen style id, or NULL for no choice.
-- The Worker checks it against the tier on every write and drops an
-- unknown id on read.
ALTER TABLE profiles ADD COLUMN visual_style TEXT;
