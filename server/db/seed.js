require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const db = require('./database');

const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'admin123';
const ADMIN_DISPLAY  = 'Admin';

const existing = db.prepare('SELECT user_id FROM users WHERE username = ?').get(ADMIN_USERNAME);
if (existing) {
  console.log('Admin account already exists. Skipping seed.');
  process.exit(0);
}

const hash = bcrypt.hashSync(ADMIN_PASSWORD, 10);
db.prepare(
  'INSERT INTO users (username, password_hash, display_name, tokens, is_admin) VALUES (?, ?, ?, ?, 1)'
).run(ADMIN_USERNAME, hash, ADMIN_DISPLAY, 99999);

console.log('Admin account created.');
console.log('  Username:', ADMIN_USERNAME);
console.log('  Password:', ADMIN_PASSWORD);
console.log('Change the password after first login!');
