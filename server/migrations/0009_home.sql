-- 마이 하우스 (client game/home.ts): each player's farm as friends see it, the help friends leave (watering /
-- harvesting, applied by the owner's game next time it opens) and a guestbook.
CREATE TABLE IF NOT EXISTS homes (
  user_id INTEGER PRIMARY KEY,
  view TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS home_help (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL,
  from_name TEXT NOT NULL,
  kind TEXT NOT NULL,
  plots TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS home_help_owner ON home_help (owner_id, id);
CREATE TABLE IF NOT EXISTS home_book (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER NOT NULL,
  from_name TEXT NOT NULL,
  text TEXT NOT NULL,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS home_book_owner ON home_book (owner_id, id);
