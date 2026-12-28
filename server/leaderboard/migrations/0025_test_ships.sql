-- Test ships of a beta tester (shared/test-ships.ts), open after some hours of play:
-- 0 closed, 1 open and the email about them still to send, 2 open and the email sent.
ALTER TABLE users ADD COLUMN test_ships INTEGER NOT NULL DEFAULT 0 CHECK (test_ships IN (0, 1, 2));
