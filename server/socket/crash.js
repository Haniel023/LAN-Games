const db = require('../db/database');
const { generateCrashPoint, getMultiplier } = require('../game/crashEngine');
const { getAllBotUsers, replenishBotTokens } = require('../game/botManager');

const BETTING_SECONDS  = 10;
const AUTO_ROUND_DELAY = 8000;
const MIN_FOR_AUTO     = 3;
const MAX_BOTS         = 5;
const TICK_MS          = 100;
const ROOM             = 'crash';

let _broadcastLobbyState = null;

const executePlaceBet = db.transaction((userId, amount, roundId) => {
  const user = db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(userId);
  if (!user) throw new Error('User not found');
  if (user.tokens < amount) throw new Error('Insufficient tokens');
  const dup = db.prepare('SELECT bet_id FROM crash_bets WHERE round_id = ? AND user_id = ?').get(roundId, userId);
  if (dup) throw new Error('Already placed a bet this round');
  db.prepare('UPDATE users SET tokens = tokens - ? WHERE user_id = ?').run(amount, userId);
  db.prepare('INSERT INTO crash_bets (round_id, user_id, amount) VALUES (?, ?, ?)').run(roundId, userId, amount);
  db.prepare('INSERT INTO token_transactions (user_id, amount, reason, ref_round_id) VALUES (?, ?, ?, ?)').run(userId, -amount, 'bet_placed', roundId);
  return db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(userId).tokens;
});

const executeCashOut = db.transaction((userId, mult, roundId) => {
  const bet = db.prepare('SELECT bet_id, amount, cashout_mult FROM crash_bets WHERE round_id = ? AND user_id = ?').get(roundId, userId);
  if (!bet) throw new Error('No bet found');
  if (bet.cashout_mult !== null) throw new Error('Already cashed out');
  const payout = Math.floor(bet.amount * mult);
  db.prepare('UPDATE crash_bets SET cashout_mult=?, payout_total=? WHERE bet_id=?').run(mult, payout, bet.bet_id);
  db.prepare('UPDATE users SET tokens = tokens + ? WHERE user_id = ?').run(payout, userId);
  db.prepare('INSERT INTO token_transactions (user_id, amount, reason, ref_round_id) VALUES (?, ?, ?, ?)').run(userId, payout, 'bet_won', roundId);
  return { payout, newBalance: db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(userId).tokens };
});

let gameState = {
  status: 'waiting', roundId: null, activeBets: [],
  crashPoint: null, currentMult: 1.0, ticks: 0,
  countdown: 0, autoRun: true, players: [], bots: [],
  botTargets: {},   // userId → target multiplier
  recentCrashes: [], // last 10 crash points
};
let tickTimer    = null;
let autoRunTimer = null;
let runTimer     = null;

function getGameState() { return gameState; }
function totalCount()   { return gameState.players.length + gameState.bots.length; }

function broadcastState(io) {
  io.to(ROOM).emit('crash:state', {
    status: gameState.status, roundId: gameState.roundId, activeBets: gameState.activeBets,
    currentMult: gameState.currentMult, countdown: gameState.countdown,
    autoRun: gameState.autoRun, recentCrashes: gameState.recentCrashes,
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
  io.to(ROOM).emit('crash:leaderboard', rows);
}

function clearBotsIfEmpty(io) {
  if (gameState.players.length === 0 && gameState.bots.length > 0) {
    gameState.bots = [];
    gameState.botTargets = {};
    if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    broadcastState(io);
    if (_broadcastLobbyState) _broadcastLobbyState(io);
  }
}

function scheduleBotBet(bot, roundId, io) {
  const amount = (Math.floor(Math.random() * 10) + 1) * 10;
  const target = 1.2 + Math.random() * 3.8; // cash out between 1.2x and 5x
  const delay  = Math.random() * 8000; // within first 8 of 10 seconds
  setTimeout(() => {
    const state = getGameState();
    if (state.status !== 'betting' || state.roundId !== roundId) return;
    try {
      executePlaceBet(bot.user_id, amount, roundId);
      state.activeBets.push({ userId: bot.user_id, displayName: bot.display_name, amount, cashedOut: false, cashoutMult: null, isBot: true });
      state.botTargets[bot.user_id] = Math.round(target * 100) / 100;
      io.to(ROOM).emit('crash:bet_placed', { userId: bot.user_id, displayName: bot.display_name, amount, isBot: true });
    } catch { /* ignore */ }
  }, delay);
}

function beginNewRound(io) {
  if (gameState.status === 'betting' || gameState.status === 'running') return;
  const r = db.prepare("INSERT INTO game_rounds (game_type, status) VALUES ('crash', 'countdown')").run();
  gameState.status = 'betting'; gameState.roundId = r.lastInsertRowid;
  gameState.activeBets = []; gameState.crashPoint = null;
  gameState.currentMult = 1.0; gameState.ticks = 0;
  gameState.countdown = BETTING_SECONDS; gameState.botTargets = {};

  for (const bot of gameState.bots) scheduleBotBet(bot, gameState.roundId, io);
  if (_broadcastLobbyState) _broadcastLobbyState(io);

  io.to(ROOM).emit('crash:betting_started', { roundId: gameState.roundId, seconds: BETTING_SECONDS });
  io.to(ROOM).emit('crash:tick_bet', { countdown: BETTING_SECONDS });

  tickTimer = setInterval(() => {
    gameState.countdown -= 1;
    io.to(ROOM).emit('crash:tick_bet', { countdown: gameState.countdown });
    if (gameState.countdown <= 0) {
      clearInterval(tickTimer); tickTimer = null;
      startRunning(io);
    }
  }, 1000);
}

function startRunning(io) {
  gameState.crashPoint = generateCrashPoint();
  gameState.status     = 'running';
  gameState.ticks      = 0;
  io.to(ROOM).emit('crash:running', { roundId: gameState.roundId });
  if (_broadcastLobbyState) _broadcastLobbyState(io);

  runTimer = setInterval(() => {
    gameState.ticks += 1;
    gameState.currentMult = getMultiplier(gameState.ticks);

    // Check bot auto-cashouts
    for (const [uid, target] of Object.entries(gameState.botTargets)) {
      if (gameState.currentMult >= target) {
        processCashOut(parseInt(uid), gameState.currentMult, io);
        delete gameState.botTargets[uid];
      }
    }

    if (gameState.currentMult >= gameState.crashPoint) {
      clearInterval(runTimer); runTimer = null;
      triggerCrash(io);
    } else {
      io.to(ROOM).emit('crash:mult_tick', { mult: gameState.currentMult });
    }
  }, TICK_MS);
}

function processCashOut(userId, mult, io) {
  const bet = gameState.activeBets.find(b => b.userId === userId && !b.cashedOut);
  if (!bet) return;
  try {
    const { payout, newBalance } = executeCashOut(userId, mult, gameState.roundId);
    bet.cashedOut = true; bet.cashoutMult = mult;
    const u = db.prepare('SELECT display_name FROM users WHERE user_id = ?').get(userId);
    io.to(ROOM).emit('crash:cashed_out', { userId, displayName: u.display_name, mult, payout });
    io.to(`user:${userId}`).emit('token:updated', { userId, newBalance, delta: payout });
  } catch { /* already cashed out or not found */ }
}

function triggerCrash(io) {
  const botIds = gameState.bots.map(b => b.user_id);

  // Mark all non-cashed-out bets as lost in DB
  db.transaction(() => {
    db.prepare(`UPDATE game_rounds SET status='finished', rolled_at=datetime('now'), finished_at=datetime('now') WHERE round_id=?`).run(gameState.roundId);
    for (const b of gameState.activeBets) {
      if (!b.cashedOut) {
        db.prepare('UPDATE crash_bets SET cashout_mult=NULL, payout_total=0 WHERE round_id=? AND user_id=?').run(gameState.roundId, b.userId);
      }
    }
    replenishBotTokens(botIds);
  })();

  gameState.status = 'crashed';
  gameState.recentCrashes = [gameState.crashPoint, ...gameState.recentCrashes].slice(0, 10);

  io.to(ROOM).emit('crash:result', {
    roundId: gameState.roundId,
    crashPoint: gameState.crashPoint,
    bets: gameState.activeBets,
  });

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
    if (gameState.status === 'betting' || gameState.status === 'running') return;
    if (!gameState.autoRun || totalCount() < MIN_FOR_AUTO) return;
    beginNewRound(io);
  }, AUTO_ROUND_DELAY);
}

function registerCrashHandlers(io, socket, broadcastLobbyState) {
  _broadcastLobbyState = broadcastLobbyState;

  socket.on('crash:join', () => {
    socket.join(ROOM);
    const player = { socketId: socket.id, userId: socket.user.userId, displayName: socket.user.displayName, is_admin: socket.user.is_admin, startingTokens: 0 };
    const dbUser = db.prepare('SELECT display_name, tokens FROM users WHERE user_id = ?').get(socket.user.userId);
    if (dbUser) { player.displayName = dbUser.display_name; player.startingTokens = dbUser.tokens; }
    gameState.players = gameState.players.filter(p => p.userId !== socket.user.userId);
    gameState.players.push(player);
    socket.emit('crash:state', { status: gameState.status, roundId: gameState.roundId, activeBets: gameState.activeBets, currentMult: gameState.currentMult, countdown: gameState.countdown, autoRun: gameState.autoRun, recentCrashes: gameState.recentCrashes, players: gameState.players.map(p => ({ userId: p.userId, displayName: p.displayName, is_admin: p.is_admin })), bots: gameState.bots, totalCount: totalCount() });
    broadcastState(io); broadcastLobbyState(io); maybeAutoRun(io);
  });

  socket.on('crash:leave', () => {
    gameState.players = gameState.players.filter(p => p.socketId !== socket.id);
    socket.leave(ROOM); clearBotsIfEmpty(io); broadcastState(io); broadcastLobbyState(io);
    if (autoRunTimer && totalCount() < MIN_FOR_AUTO) { clearTimeout(autoRunTimer); autoRunTimer = null; }
  });

  socket.on('crash:start_round', () => {
    if (!socket.user.is_admin) return socket.emit('error', { message: 'Admin only' });
    if (gameState.status === 'betting' || gameState.status === 'running') return socket.emit('error', { message: 'Round in progress' });
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    if (runTimer)  { clearInterval(runTimer);  runTimer  = null; }
    if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    beginNewRound(io);
  });

  socket.on('crash:toggle_auto_run', () => {
    if (!socket.user.is_admin) return socket.emit('error', { message: 'Admin only' });
    gameState.autoRun = !gameState.autoRun;
    if (gameState.autoRun) maybeAutoRun(io);
    else if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    broadcastState(io);
  });

  socket.on('crash:place_bet', ({ amount }) => {
    if (gameState.status !== 'betting') return socket.emit('error', { message: 'Betting is closed' });
    if (!Number.isInteger(amount) || amount < 1) return socket.emit('error', { message: 'Invalid amount' });
    try {
      const newBalance = executePlaceBet(socket.user.userId, amount, gameState.roundId);
      const u = db.prepare('SELECT display_name FROM users WHERE user_id = ?').get(socket.user.userId);
      gameState.activeBets.push({ userId: socket.user.userId, displayName: u.display_name, amount, cashedOut: false, cashoutMult: null, isBot: false });
      io.to(ROOM).emit('crash:bet_placed', { userId: socket.user.userId, displayName: u.display_name, amount });
      socket.emit('token:updated', { userId: socket.user.userId, newBalance, delta: -amount });
    } catch (err) { socket.emit('error', { message: err.message }); }
  });

  socket.on('crash:cash_out', () => {
    if (gameState.status !== 'running') return socket.emit('error', { message: 'Not in running phase' });
    processCashOut(socket.user.userId, gameState.currentMult, io);
  });

  socket.on('crash:add_bot', () => {
    if (gameState.bots.length >= MAX_BOTS) return socket.emit('error', { message: `Max ${MAX_BOTS} bots` });
    const used = new Set(gameState.bots.map(b => b.user_id));
    const next = getAllBotUsers().find(b => !used.has(b.user_id));
    if (!next) return socket.emit('error', { message: 'No more bots available' });
    gameState.bots.push(next); broadcastState(io); broadcastLobbyState(io); maybeAutoRun(io);
  });

  socket.on('crash:remove_bot', ({ botId }) => {
    gameState.bots = gameState.bots.filter(b => b.user_id !== botId);
    broadcastState(io); broadcastLobbyState(io);
  });

  socket.on('disconnect', () => {
    gameState.players = gameState.players.filter(p => p.socketId !== socket.id);
    clearBotsIfEmpty(io); broadcastState(io); broadcastLobbyState(io);
    if (autoRunTimer && totalCount() < MIN_FOR_AUTO) { clearTimeout(autoRunTimer); autoRunTimer = null; }
  });
}

function getCrashPublicState() {
  return { id: 'crash', name: 'Crash!', icon: '📈', description: 'Watch the multiplier rise — cash out before it crashes!', status: gameState.status, playerCount: gameState.players.length, botCount: gameState.bots.length, totalCount: totalCount(), autoRun: gameState.autoRun };
}

module.exports = { registerCrashHandlers, getCrashPublicState };
