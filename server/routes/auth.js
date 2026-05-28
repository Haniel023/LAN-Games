const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db/database');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    { userId: user.user_id, username: user.username, is_admin: !!user.is_admin },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );
}

function safeUser(user) {
  const { password_hash, ...rest } = user;
  return rest;
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  const { username, password, displayName } = req.body;
  if (!username || !password || !displayName) {
    return res.status(400).json({ message: 'username, password, and displayName are required' });
  }
  if (username.length < 3 || username.length > 20) {
    return res.status(400).json({ message: 'Username must be 3–20 characters' });
  }
  if (password.length < 4) {
    return res.status(400).json({ message: 'Password must be at least 4 characters' });
  }

  const existing = db.prepare('SELECT user_id FROM users WHERE username = ?').get(username);
  if (existing) {
    return res.status(409).json({ message: 'Username already taken' });
  }

  const hash = await bcrypt.hash(password, 10);
  const result = db.prepare(
    'INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)'
  ).run(username, hash, displayName.trim());

  db.prepare(
    'INSERT INTO token_transactions (user_id, amount, reason) VALUES (?, ?, ?)'
  ).run(result.lastInsertRowid, 100, 'register');

  const user = db.prepare('SELECT * FROM users WHERE user_id = ?').get(result.lastInsertRowid);
  res.status(201).json({ token: signToken(user), user: safeUser(user) });
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: 'username and password are required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !user.is_active) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ message: 'Invalid credentials' });
  }

  res.json({ token: signToken(user), user: safeUser(user) });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE user_id = ?').get(req.user.userId);
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(safeUser(user));
});

module.exports = router;
