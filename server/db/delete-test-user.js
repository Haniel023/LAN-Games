require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const db = require('./database');

const user = db.prepare("SELECT user_id, display_name FROM users WHERE username = 'testuser'").get();
if (!user) {
  console.log('testuser not found — nothing to delete');
  process.exit(0);
}

const deleteUser = db.transaction(() => {
  const txns = db.prepare('DELETE FROM token_transactions WHERE user_id = ?').run(user.user_id);
  const bets = db.prepare('DELETE FROM bets WHERE user_id = ?').run(user.user_id);
  db.prepare('DELETE FROM users WHERE user_id = ?').run(user.user_id);
  return { txns: txns.changes, bets: bets.changes };
});

const result = deleteUser();
console.log(`Deleted user: ${user.display_name} (id: ${user.user_id})`);
console.log(`  Removed ${result.txns} transactions, ${result.bets} bets`);
