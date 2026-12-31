-- Per-player inbox dismissals; shared announcements remain visible to other players.
CREATE TABLE message_deletes (
  message_id TEXT NOT NULL REFERENCES messages(id),
  user_id    TEXT NOT NULL REFERENCES users(id),
  deleted_at INTEGER NOT NULL,
  PRIMARY KEY (message_id, user_id)
);

CREATE INDEX message_deletes_user ON message_deletes (user_id, deleted_at);
