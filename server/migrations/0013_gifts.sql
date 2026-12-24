-- 친구 선물 (client game/gifts.ts): goods, balls, furniture and TP sent to a mutual friend. The sender's game takes the
-- things first and keeps the gift (meta.giftOut) until the server says it was taken or cancelled. The id is made by the
-- sender's game, so a resend after a lost answer is the same row. A take carries the receiver's token: a retry with the
-- same token is the same take (paid once), another device's token is refused. status: 'sent' | 'taken' | 'cancelled'.
CREATE TABLE IF NOT EXISTS gifts (
  id TEXT PRIMARY KEY,
  from_id INTEGER NOT NULL,
  to_id INTEGER NOT NULL,
  kind TEXT NOT NULL,
  item TEXT NOT NULL,
  n INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'sent',
  token TEXT NOT NULL DEFAULT '',
  at INTEGER NOT NULL,
  done_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS gifts_to ON gifts (to_id, status);
CREATE INDEX IF NOT EXISTS gifts_from ON gifts (from_id, at);
