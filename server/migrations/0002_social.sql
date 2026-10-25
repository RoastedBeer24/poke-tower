ALTER TABLE users ADD COLUMN last_seen INTEGER NOT NULL DEFAULT 0;
-- One row per direction; two rows (a->b and b->a) mean the two are friends.
CREATE TABLE friends (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  friend_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, friend_id)
);
CREATE INDEX friends_friend ON friends(friend_id);
CREATE TABLE invites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  from_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  room TEXT NOT NULL,
  mode TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX invites_to ON invites(to_id, created_at);
-- Previous versions of each save slot (newest kept, older pruned).
CREATE TABLE slot_backups (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slot INTEGER NOT NULL,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  saved_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, slot, saved_at)
);
