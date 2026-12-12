-- Password proofs (docs/accounts-design.md, decision 5, revised in
-- v0.26.0): the browser stretches the password over this per-account salt
-- and the Worker stores a cheap hash of the result. Hashes made from raw
-- passwords no longer verify, so they are cleared; such accounts set a new
-- password with "Forgot password". No account had one in production.
ALTER TABLE users ADD COLUMN password_salt TEXT;
UPDATE users SET password_hash = NULL WHERE password_hash IS NOT NULL;
