const express = require('express');
const db = require('../db/database');
const requireAuth = require('../middleware/requireAuth');

const router = express.Router();

// GET /api/rounds?limit=20
router.get('/rounds', requireAuth, (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 20, 100);
  const rows = db.prepare(
    `SELECT round_id, status, dice_result, started_at, finished_at
     FROM game_rounds ORDER BY round_id DESC LIMIT ?`
  ).all(limit);
  res.json(rows.map(r => ({
    ...r,
    dice_result: r.dice_result ? JSON.parse(r.dice_result) : null
  })));
});

// GET /api/rounds/:id
router.get('/rounds/:id', requireAuth, (req, res) => {
  const round = db.prepare('SELECT * FROM game_rounds WHERE round_id = ?').get(req.params.id);
  if (!round) return res.status(404).json({ message: 'Round not found' });

  const bets = db.prepare(
    `SELECT b.bet_id, b.color, b.amount, b.payout_mult, b.payout_total,
            u.display_name, u.user_id
     FROM bets b JOIN users u ON b.user_id = u.user_id
     WHERE b.round_id = ?`
  ).all(round.round_id);

  res.json({
    ...round,
    dice_result: round.dice_result ? JSON.parse(round.dice_result) : null,
    bets
  });
});

module.exports = router;
