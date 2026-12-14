-- 지하 발굴장 (the remade mine): its sparkling walls and ore veins are shared by everyone online. A spot someone
-- works is gone for the others (claimed while they dig, then taken) and comes back a while after it was taken
-- (ids with `_r` after an hour, the rest after 10 minutes; server/src/index.ts mine*).
CREATE TABLE IF NOT EXISTS mine_spots (
  spot TEXT PRIMARY KEY,
  taken_at INTEGER NOT NULL DEFAULT 0,
  claim_user INTEGER,
  claim_until INTEGER NOT NULL DEFAULT 0
);
