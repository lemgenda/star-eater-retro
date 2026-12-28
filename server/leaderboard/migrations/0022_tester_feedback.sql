-- Problem reports and surveys of the beta testers (shared/tester-contract.ts).
CREATE TABLE tester_reports (
  id         TEXT PRIMARY KEY,
  user_id    TEXT REFERENCES users(id),   -- null once the test has ended
  kind       TEXT NOT NULL,
  text       TEXT NOT NULL,
  place_json TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  created_at INTEGER NOT NULL
);

CREATE INDEX tester_reports_status ON tester_reports (status, created_at);
CREATE INDEX tester_reports_user ON tester_reports (user_id, created_at);

CREATE TABLE survey_answers (
  user_id      TEXT REFERENCES users(id), -- null once the test has ended
  survey       TEXT NOT NULL,
  answers_json TEXT NOT NULL,
  answered_at  INTEGER NOT NULL,
  PRIMARY KEY (user_id, survey)
);

-- When a survey became due, so one email can follow after three days without an answer.
CREATE TABLE survey_reminders (
  user_id   TEXT NOT NULL REFERENCES users(id),
  survey    TEXT NOT NULL,
  due_at    INTEGER NOT NULL,
  mailed_at INTEGER,
  PRIMARY KEY (user_id, survey)
);
