const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db/database');
const requireAuth = require('../middleware/requireAuth');
const requireAdmin = require('../middleware/requireAdmin');

const router = express.Router();

// GET /api/users/leaderboard — public, real players only (no bots, no admins)
router.get('/leaderboard', (req, res) => {
  const rows = db.prepare(
    `SELECT user_id, display_name, tokens
     FROM users WHERE is_active = 1 AND is_bot = 0 AND is_admin = 0
     ORDER BY tokens DESC LIMIT 30`
  ).all();
  res.json(rows.map((r, i) => ({ ...r, rank: i + 1 })));
});

// GET /api/users — admin only
router.get('/', requireAdmin, (req, res) => {
  const rows = db.prepare(
    `SELECT user_id, username, display_name, tokens, is_admin, is_active, created_at
     FROM users ORDER BY created_at DESC`
  ).all();
  res.json(rows);
});

// PUT /api/users/:id — admin only (update tokens, admin flag, active flag)
router.put('/:id', requireAdmin, (req, res) => {
  const userId = parseInt(req.params.id, 10);
  const user = db.prepare('SELECT * FROM users WHERE user_id = ?').get(userId);
  if (!user) return res.status(404).json({ message: 'User not found' });

  const { tokens, is_admin, is_active, grantAmount } = req.body;

  const updateUser = db.transaction(() => {
    if (grantAmount !== undefined) {
      const amount = parseInt(grantAmount, 10);
      if (isNaN(amount) || amount === 0) throw new Error('Invalid grant amount');
      db.prepare('UPDATE users SET tokens = tokens + ? WHERE user_id = ?').run(amount, userId);
      db.prepare(
        'INSERT INTO token_transactions (user_id, amount, reason) VALUES (?, ?, ?)'
      ).run(userId, amount, 'admin_grant');
    } else {
      const updates = [];
      const params = [];
      if (tokens !== undefined) { updates.push('tokens = ?'); params.push(parseInt(tokens, 10)); }
      if (is_admin !== undefined) { updates.push('is_admin = ?'); params.push(is_admin ? 1 : 0); }
      if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }
      if (updates.length === 0) throw new Error('Nothing to update');
      params.push(userId);
      db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE user_id = ?`).run(...params);
    }
  });

  try {
    updateUser();
  } catch (err) {
    return res.status(400).json({ message: err.message });
  }

  const updated = db.prepare(
    'SELECT user_id, username, display_name, tokens, is_admin, is_active FROM users WHERE user_id = ?'
  ).get(userId);
  res.json(updated);
});

// PUT /api/users/:id/password — admin only
router.put('/:id/password', requireAdmin, async (req, res) => {
  const userId = parseInt(req.params.id, 10);
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 4) {
    return res.status(400).json({ message: 'Password must be at least 4 characters' });
  }
  const hash = await bcrypt.hash(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE user_id = ?').run(hash, userId);
  res.json({ success: true });
});

// GET /api/users/me/transactions — own token history
router.get('/me/transactions', requireAuth, (req, res) => {
  const rows = db.prepare(
    `SELECT amount, reason, ref_round_id, created_at
     FROM token_transactions WHERE user_id = ?
     ORDER BY created_at DESC LIMIT 50`
  ).all(req.user.userId);
  res.json(rows);
});

module.exports = router;
