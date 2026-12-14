-- 고스트 배틀: each player's saved team (one per account), fought by others while they are away (the AI plays it).
-- `wins` / `losses` are the ghost's own record (a challenger losing = a ghost win). server/src/index.ts /ghost*.
CREATE TABLE IF NOT EXISTS ghosts (
  user_id INTEGER PRIMARY KEY,
  team TEXT NOT NULL,
  size INTEGER NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '',
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
-- One row per counted fight: the ghost's recent challengers, and the daily limit on results a challenger may report.
CREATE TABLE IF NOT EXISTS ghost_fights (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ghost_user INTEGER NOT NULL,
  by_user INTEGER NOT NULL,
  ghost_won INTEGER NOT NULL,
  day INTEGER NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ghost_fights_ghost ON ghost_fights (ghost_user, at);
CREATE INDEX IF NOT EXISTS ghost_fights_by ON ghost_fights (by_user, day);
