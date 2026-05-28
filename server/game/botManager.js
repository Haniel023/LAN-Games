const db = require('../db/database');
const bcrypt = require('bcryptjs');

const COLORS = ['red', 'blue', 'yellow', 'green', 'white', 'pink'];

const BOT_ROSTER = [
  { username: 'bot_mang_juan',  displayName: 'Bot Mang Juan' },
  { username: 'bot_aling_nena', displayName: 'Bot Aling Nena' },
  { username: 'bot_kuya_ben',   displayName: 'Bot Kuya Ben' },
  { username: 'bot_ate_rose',   displayName: 'Bot Ate Rose' },
  { username: 'bot_bong_bong',  displayName: 'Bot Bong Bong' },
  { username: 'bot_manang_cel', displayName: 'Bot Manang Cel' },
  { username: 'bot_tatay_bert', displayName: 'Bot Tatay Bert' },
  { username: 'bot_nanay_luz',  displayName: 'Bot Nanay Luz' },
];

const BOT_PASSWORD_HASH = bcrypt.hashSync('bot-internal-secret', 4);

function ensureBotsExist() {
  for (const bot of BOT_ROSTER) {
    const existing = db.prepare('SELECT user_id FROM users WHERE username = ?').get(bot.username);
    if (!existing) {
      db.prepare(
        'INSERT INTO users (username, password_hash, display_name, tokens, is_bot) VALUES (?, ?, ?, ?, 1)'
      ).run(bot.username, BOT_PASSWORD_HASH, bot.displayName, 99999);
    } else {
      // Ensure is_bot is set (in case migration ran after seed)
      db.prepare('UPDATE users SET is_bot = 1, tokens = 99999 WHERE username = ? AND is_bot = 0').run(bot.username);
    }
  }
}

function getAllBotUsers() {
  return db.prepare(
    'SELECT user_id, display_name, tokens FROM users WHERE is_bot = 1 AND is_active = 1 ORDER BY user_id'
  ).all();
}

// Replenish bot tokens after each round so they never go broke
function replenishBotTokens(botIds) {
  for (const botId of botIds) {
    db.prepare('UPDATE users SET tokens = 99999 WHERE user_id = ?').run(botId);
  }
}

// Schedule bets for a single bot during the countdown.
// getState() returns the live gameState object (getter avoids stale reference).
function scheduleBotBets(bot, roundId, getState, executePlaceBet, io) {
  const numBets = Math.floor(Math.random() * 2) + 1; // 1–2 colors per bot
  const shuffled = [...COLORS].sort(() => Math.random() - 0.5);
  const chosenColors = shuffled.slice(0, numBets);

  for (const color of chosenColors) {
    // Random delay between 3 and 25 seconds into the 30-second countdown
    const delay = (3 + Math.random() * 22) * 1000;
    const amount = (Math.floor(Math.random() * 8) + 1) * 10; // 10–80 tokens

    setTimeout(() => {
      const state = getState();
      if (state.status !== 'countdown' || state.roundId !== roundId) return;

      try {
        executePlaceBet(bot.user_id, color, amount, roundId);
        state.activeBets.push({
          userId: bot.user_id,
          displayName: bot.display_name,
          color,
          amount,
          isBot: true,
        });
        io.to('color-game').emit('game:bet_placed', {
          userId: bot.user_id,
          displayName: bot.display_name,
          color,
          amount,
          isBot: true,
        });
      } catch {
        // Ignore — e.g. duplicate bet on same color
      }
    }, delay);
  }
}

module.exports = { ensureBotsExist, getAllBotUsers, replenishBotTokens, scheduleBotBets };
