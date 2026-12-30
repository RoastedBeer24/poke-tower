-- 레이드 존 (client game/raid/dens.ts): which opening of which den somebody has already won. The dens themselves are a function of the clock; a den in this table is gone for everybody until it opens next.
-- Rows are dropped a few hours later (server/src/index.ts /raid*).
CREATE TABLE IF NOT EXISTS raid_clears (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS raid_clears_at ON raid_clears (at);
