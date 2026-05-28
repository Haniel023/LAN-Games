const db = require('./database');

// Add is_bot column if missing
try {
  db.exec('ALTER TABLE users ADD COLUMN is_bot INTEGER NOT NULL DEFAULT 0');
  console.log('[migrate] Added is_bot column to users');
} catch (e) {
  if (!e.message.includes('duplicate column') && !e.message.includes('already exists')) {
    throw e;
  }
}
