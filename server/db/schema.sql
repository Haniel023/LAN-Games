PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;

CREATE TABLE IF NOT EXISTS users (
  user_id       INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT    NOT NULL,
  display_name  TEXT    NOT NULL,
  tokens        INTEGER NOT NULL DEFAULT 100,
  is_admin      INTEGER NOT NULL DEFAULT 0,
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS game_rounds (
  round_id    INTEGER PRIMARY KEY AUTOINCREMENT,
  game_type   TEXT    NOT NULL DEFAULT 'color_game',
  status      TEXT    NOT NULL DEFAULT 'waiting',
  dice_result TEXT,
  started_at  TEXT    NOT NULL DEFAULT (datetime('now')),
  rolled_at   TEXT,
  finished_at TEXT
);

CREATE TABLE IF NOT EXISTS bets (
  bet_id       INTEGER PRIMARY KEY AUTOINCREMENT,
  round_id     INTEGER NOT NULL REFERENCES game_rounds(round_id),
  user_id      INTEGER NOT NULL REFERENCES users(user_id),
  color        TEXT    NOT NULL,
  amount       INTEGER NOT NULL CHECK(amount >= 1),
  payout_mult  INTEGER,
  payout_total INTEGER,
  placed_at    TEXT    NOT NULL DEFAULT (datetime('now')),
  UNIQUE(round_id, user_id, color)
);

CREATE TABLE IF NOT EXISTS token_transactions (
  txn_id       INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(user_id),
  amount       INTEGER NOT NULL,
  reason       TEXT    NOT NULL,
  ref_round_id INTEGER REFERENCES game_rounds(round_id),
  created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_bets_round ON bets(round_id);
CREATE INDEX IF NOT EXISTS idx_bets_user  ON bets(user_id);
CREATE INDEX IF NOT EXISTS idx_txn_user   ON token_transactions(user_id);
