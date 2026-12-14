-- Admin stats (client game/dailyStats.ts): each player's daily summary, TP earned by source and plays per content,
-- uploaded by their game (upserted per user and local day). `is_test` marks the deploy smoke test's accounts
-- (server/smoke.mjs), left out of the admin totals.
CREATE TABLE IF NOT EXISTS daily_stats (
  user_id INTEGER NOT NULL,
  day INTEGER NOT NULL,
  tp TEXT NOT NULL,
  "use" TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, day)
);
CREATE INDEX IF NOT EXISTS daily_stats_day ON daily_stats (day);
ALTER TABLE users ADD COLUMN is_test INTEGER NOT NULL DEFAULT 0;
