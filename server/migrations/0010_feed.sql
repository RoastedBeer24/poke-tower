-- 친구 소식 (client game/feed.ts): small events a player shares with mutual friends (a new best win streak, a gold
-- achievement, a rare scout signing, a bigger house). Kept 14 days; read as the last ~50 of one's mutual friends.
CREATE TABLE IF NOT EXISTS feed (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  data TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS feed_user_at ON feed (user_id, at);
CREATE INDEX IF NOT EXISTS feed_at ON feed (at);
