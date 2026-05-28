require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('./database');

const tables = [
  `CREATE TABLE IF NOT EXISTS lucky7_bets (
    bet_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    round_id     INTEGER NOT NULL REFERENCES game_rounds(round_id),
    user_id      INTEGER NOT NULL REFERENCES users(user_id),
    choice       TEXT    NOT NULL,
    amount       INTEGER NOT NULL CHECK(amount >= 1),
    payout_mult  REAL,
    payout_total INTEGER,
    placed_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE(round_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS crash_bets (
    bet_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    round_id     INTEGER NOT NULL REFERENCES game_rounds(round_id),
    user_id      INTEGER NOT NULL REFERENCES users(user_id),
    amount       INTEGER NOT NULL CHECK(amount >= 1),
    cashout_mult REAL,
    payout_total INTEGER,
    placed_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE(round_id, user_id)
  )`,
  `CREATE TABLE IF NOT EXISTS trivia_bets (
    bet_id       INTEGER PRIMARY KEY AUTOINCREMENT,
    round_id     INTEGER NOT NULL REFERENCES game_rounds(round_id),
    user_id      INTEGER NOT NULL REFERENCES users(user_id),
    amount       INTEGER NOT NULL CHECK(amount >= 1),
    answer       TEXT    NOT NULL,
    is_correct   INTEGER,
    payout_mult  REAL,
    payout_total INTEGER,
    placed_at    TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE(round_id, user_id)
  )`,
];

for (const sql of tables) {
  try { db.exec(sql); } catch (e) { console.error('[migrate2]', e.message); }
}
console.log('[migrate2] done');
