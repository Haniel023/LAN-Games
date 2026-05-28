const db = require('../db/database');
const { rollDice, calculatePayouts } = require('../game/lucky7Engine');
const { getAllBotUsers, replenishBotTokens } = require('../game/botManager');

const COUNTDOWN_SECONDS = 20;
const AUTO_ROUND_DELAY  = 8000;
const MIN_FOR_AUTO      = 3;
const MAX_BOTS          = 5;
const ROOM              = 'lucky7';
const CHOICES           = ['under', 'seven', 'over'];

let _broadcastLobbyState = null;

const executePlaceBet = db.transaction((userId, choice, amount, roundId) => {
  const user = db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(userId);
  if (!user) throw new Error('User not found');
  if (user.tokens < amount) throw new Error('Insufficient tokens');
  const dup = db.prepare('SELECT bet_id FROM lucky7_bets WHERE round_id = ? AND user_id = ?').get(roundId, userId);
  if (dup) throw new Error('Already bet this round');
  db.prepare('UPDATE users SET tokens = tokens - ? WHERE user_id = ?').run(amount, userId);
  db.prepare('INSERT INTO lucky7_bets (round_id, user_id, choice, amount) VALUES (?, ?, ?, ?)').run(roundId, userId, choice, amount);
  db.prepare('INSERT INTO token_transactions (user_id, amount, reason, ref_round_id) VALUES (?, ?, ?, ?)').run(userId, -amount, 'bet_placed', roundId);
  return db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(userId).tokens;
});

let gameState = {
  status: 'waiting', roundId: null, activeBets: [],
  diceResult: null, outcome: null, countdown: 0,
  autoRun: true, players: [], bots: [],
};
let tickTimer = null;
let autoRunTimer = null;

function getGameState() { return gameState; }
function totalCount()   { return gameState.players.length + gameState.bots.length; }

function broadcastState(io) {
  io.to(ROOM).emit('lucky7:state', {
    status: gameState.status, roundId: gameState.roundId, activeBets: gameState.activeBets,
    diceResult: gameState.diceResult, outcome: gameState.outcome, countdown: gameState.countdown,
    autoRun: gameState.autoRun,
    players: gameState.players.map(p => ({ userId: p.userId, displayName: p.displayName, is_admin: p.is_admin })),
    bots: gameState.bots, totalCount: totalCount(),
  });
}

function broadcastSessionLeaderboard(io) {
  const rows = gameState.players.filter(p => !p.is_admin).map(p => {
    const cur = db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(p.userId);
    const tokens = cur ? cur.tokens : p.startingTokens;
    return { userId: p.userId, displayName: p.displayName, tokens, sessionGain: tokens - p.startingTokens };
  }).sort((a, b) => b.sessionGain - a.sessionGain).map((r, i) => ({ ...r, rank: i + 1 }));
  io.to(ROOM).emit('lucky7:leaderboard', rows);
}

function clearBotsIfEmpty(io) {
  if (gameState.players.length === 0 && gameState.bots.length > 0) {
    gameState.bots = [];
    if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    broadcastState(io);
    if (_broadcastLobbyState) _broadcastLobbyState(io);
  }
}

function scheduleBotBets(bot, roundId, io) {
  const choice  = CHOICES[Math.floor(Math.random() * CHOICES.length)];
  const amount  = (Math.floor(Math.random() * 8) + 1) * 10;
  const delay   = (2 + Math.random() * 15) * 1000;
  setTimeout(() => {
    const state = getGameState();
    if (state.status !== 'countdown' || state.roundId !== roundId) return;
    try {
      executePlaceBet(bot.user_id, choice, amount, roundId);
      state.activeBets.push({ userId: bot.user_id, displayName: bot.display_name, choice, amount, isBot: true });
      io.to(ROOM).emit('lucky7:bet_placed', { userId: bot.user_id, displayName: bot.display_name, choice, amount, isBot: true });
    } catch { /* ignore dup/insufficient */ }
  }, delay);
}

function beginNewRound(io) {
  if (gameState.status === 'countdown' || gameState.status === 'rolling') return;
  const r = db.prepare("INSERT INTO game_rounds (game_type, status) VALUES ('lucky7', 'countdown')").run();
  gameState.status = 'countdown'; gameState.roundId = r.lastInsertRowid;
  gameState.activeBets = []; gameState.diceResult = null;
  gameState.outcome = null; gameState.countdown = COUNTDOWN_SECONDS;
  io.to(ROOM).emit('lucky7:countdown_started', { roundId: gameState.roundId, seconds: COUNTDOWN_SECONDS });
  for (const bot of gameState.bots) scheduleBotBets(bot, gameState.roundId, io);
  if (_broadcastLobbyState) _broadcastLobbyState(io);
  startTick(io);
}

function startTick(io) {
  if (tickTimer) clearInterval(tickTimer);
  io.to(ROOM).emit('lucky7:tick', { countdown: gameState.countdown });
  tickTimer = setInterval(() => {
    gameState.countdown -= 1;
    io.to(ROOM).emit('lucky7:tick', { countdown: gameState.countdown });
    if (gameState.countdown <= 0) { clearInterval(tickTimer); tickTimer = null; triggerRoll(io); }
  }, 1000);
}

function triggerRoll(io) {
  if (gameState.status !== 'countdown') return;
  gameState.status = 'rolling';
  io.to(ROOM).emit('lucky7:rolling', { roundId: gameState.roundId });
  setTimeout(() => resolveRound(io), 2500);
}

function resolveRound(io) {
  const dice = rollDice();
  const rawBets = db.prepare('SELECT bet_id, user_id, choice, amount FROM lucky7_bets WHERE round_id = ?').all(gameState.roundId);
  const resolved = calculatePayouts(rawBets, dice);
  const botIds = gameState.bots.map(b => b.user_id);

  db.transaction(() => {
    db.prepare(`UPDATE game_rounds SET status='finished', dice_result=?, rolled_at=datetime('now'), finished_at=datetime('now') WHERE round_id=?`).run(JSON.stringify(dice), gameState.roundId);
    for (const b of resolved) {
      db.prepare('UPDATE lucky7_bets SET payout_mult=?, payout_total=? WHERE bet_id=?').run(b.mult, b.payout, b.bet_id);
      if (b.payout > 0) {
        db.prepare('UPDATE users SET tokens = tokens + ? WHERE user_id = ?').run(b.payout, b.user_id);
        db.prepare('INSERT INTO token_transactions (user_id, amount, reason, ref_round_id) VALUES (?, ?, ?, ?)').run(b.user_id, b.payout, 'bet_won', gameState.roundId);
      }
    }
    replenishBotTokens(botIds);
  })();

  gameState.diceResult = dice;
  gameState.outcome = resolved[0]?.outcome || null;
  gameState.status  = 'finished';

  const winners = resolved.filter(b => b.payout > 0).map(b => {
    const u = db.prepare('SELECT display_name, tokens FROM users WHERE user_id = ?').get(b.user_id);
    return { userId: b.user_id, displayName: u.display_name, choice: b.choice, stake: b.amount, mult: b.mult, payout: b.payout, newBalance: u.tokens, isBot: botIds.includes(b.user_id) };
  });

  io.to(ROOM).emit('lucky7:result', { roundId: gameState.roundId, dice, total: dice[0]+dice[1], outcome: gameState.outcome, winners });

  for (const b of resolved) {
    if (botIds.includes(b.user_id)) continue;
    const u = db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(b.user_id);
    io.to(`user:${b.user_id}`).emit('token:updated', { userId: b.user_id, newBalance: u.tokens, delta: b.payout > 0 ? b.payout : 0 });
  }

  broadcastSessionLeaderboard(io);
  io.emit('leaderboard:updated');
  if (_broadcastLobbyState) _broadcastLobbyState(io);
  maybeAutoRun(io);
}

function maybeAutoRun(io) {
  if (!gameState.autoRun) return;
  if (totalCount() < MIN_FOR_AUTO) return;
  if (autoRunTimer) clearTimeout(autoRunTimer);
  autoRunTimer = setTimeout(() => {
    if (gameState.status === 'countdown' || gameState.status === 'rolling') return;
    if (!gameState.autoRun || totalCount() < MIN_FOR_AUTO) return;
    beginNewRound(io);
  }, AUTO_ROUND_DELAY);
}

function registerLucky7Handlers(io, socket, broadcastLobbyState) {
  _broadcastLobbyState = broadcastLobbyState;
  socket.join(`user:${socket.user.userId}`);

  socket.on('lucky7:join', () => {
    socket.join(ROOM);
    const player = { socketId: socket.id, userId: socket.user.userId, displayName: socket.user.displayName, is_admin: socket.user.is_admin, startingTokens: 0 };
    const dbUser = db.prepare('SELECT display_name, tokens FROM users WHERE user_id = ?').get(socket.user.userId);
    if (dbUser) { player.displayName = dbUser.display_name; player.startingTokens = dbUser.tokens; }
    gameState.players = gameState.players.filter(p => p.userId !== socket.user.userId);
    gameState.players.push(player);
    socket.emit('lucky7:state', { status: gameState.status, roundId: gameState.roundId, activeBets: gameState.activeBets, diceResult: gameState.diceResult, outcome: gameState.outcome, countdown: gameState.countdown, autoRun: gameState.autoRun, players: gameState.players.map(p => ({ userId: p.userId, displayName: p.displayName, is_admin: p.is_admin })), bots: gameState.bots, totalCount: totalCount() });
    broadcastState(io); broadcastLobbyState(io); maybeAutoRun(io);
  });

  socket.on('lucky7:leave', () => {
    gameState.players = gameState.players.filter(p => p.socketId !== socket.id);
    socket.leave(ROOM); clearBotsIfEmpty(io); broadcastState(io); broadcastLobbyState(io);
    if (autoRunTimer && totalCount() < MIN_FOR_AUTO) { clearTimeout(autoRunTimer); autoRunTimer = null; }
  });

  socket.on('lucky7:start_round', () => {
    if (!socket.user.is_admin) return socket.emit('error', { message: 'Admin only' });
    if (gameState.status === 'countdown' || gameState.status === 'rolling') return socket.emit('error', { message: 'Round in progress' });
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    beginNewRound(io);
  });

  socket.on('lucky7:toggle_auto_run', () => {
    if (!socket.user.is_admin) return socket.emit('error', { message: 'Admin only' });
    gameState.autoRun = !gameState.autoRun;
    if (gameState.autoRun) maybeAutoRun(io);
    else if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    broadcastState(io);
  });

  socket.on('lucky7:place_bet', ({ choice, amount }) => {
    if (gameState.status !== 'countdown') return socket.emit('error', { message: 'Betting is closed' });
    if (!CHOICES.includes(choice) || !Number.isInteger(amount) || amount < 1) return socket.emit('error', { message: 'Invalid bet' });
    try {
      const newBalance = executePlaceBet(socket.user.userId, choice, amount, gameState.roundId);
      const u = db.prepare('SELECT display_name FROM users WHERE user_id = ?').get(socket.user.userId);
      gameState.activeBets.push({ userId: socket.user.userId, displayName: u.display_name, choice, amount, isBot: false });
      io.to(ROOM).emit('lucky7:bet_placed', { userId: socket.user.userId, displayName: u.display_name, choice, amount });
      socket.emit('token:updated', { userId: socket.user.userId, newBalance, delta: -amount });
    } catch (err) { socket.emit('error', { message: err.message }); }
  });

  socket.on('lucky7:add_bot', () => {
    if (gameState.bots.length >= MAX_BOTS) return socket.emit('error', { message: `Max ${MAX_BOTS} bots` });
    const used = new Set(gameState.bots.map(b => b.user_id));
    const next = getAllBotUsers().find(b => !used.has(b.user_id));
    if (!next) return socket.emit('error', { message: 'No more bots available' });
    gameState.bots.push(next); broadcastState(io); broadcastLobbyState(io); maybeAutoRun(io);
  });

  socket.on('lucky7:remove_bot', ({ botId }) => {
    gameState.bots = gameState.bots.filter(b => b.user_id !== botId);
    broadcastState(io); broadcastLobbyState(io);
  });

  socket.on('disconnect', () => {
    gameState.players = gameState.players.filter(p => p.socketId !== socket.id);
    clearBotsIfEmpty(io); broadcastState(io); broadcastLobbyState(io);
    if (autoRunTimer && totalCount() < MIN_FOR_AUTO) { clearTimeout(autoRunTimer); autoRunTimer = null; }
  });
}

function getLucky7PublicState() {
  return { id: 'lucky7', name: 'Lucky 7', icon: '🎯', description: 'Roll 2 dice — bet Under, Exactly 7, or Over!', status: gameState.status, playerCount: gameState.players.length, botCount: gameState.bots.length, totalCount: totalCount(), autoRun: gameState.autoRun };
}

module.exports = { registerLucky7Handlers, getLucky7PublicState };
