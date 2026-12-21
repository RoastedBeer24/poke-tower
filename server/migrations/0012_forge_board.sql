-- 대장간 의뢰 게시판 (client game/forgeBoard.ts): the board itself is a function of the clock; this table only records
-- who took an order first (done_at), or who is working a repair on it right now (claim_user until claim_until).
-- Rows are dropped a few hours after their order left the board (server/src/index.ts /forge*).
CREATE TABLE IF NOT EXISTS forge_board (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  claim_until INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS forge_board_done ON forge_board (done_at);
