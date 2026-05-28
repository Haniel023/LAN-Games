const db = require('../db/database');
const { rollDice, calculatePayouts } = require('../game/colorGameEngine');
const { ensureBotsExist, getAllBotUsers, replenishBotTokens, scheduleBotBets } = require('../game/botManager');

ensureBotsExist();

const COUNTDOWN_SECONDS = 30;
const AUTO_ROUND_DELAY  = 8000;
const MIN_FOR_AUTO      = 3;
const MAX_BOTS          = 5;
const ROOM              = 'color-game';

// Injected by registerColorGameHandlers — used by module-level round fns
let _broadcastLobbyState = null;

// ─── Shared bet placement used by both human socket handlers and bots ────────
const executePlaceBet = db.transaction((userId, color, amount, roundId) => {
  const user = db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(userId);
  if (!user) throw new Error('User not found');
  if (user.tokens < amount) throw new Error('Insufficient tokens');
  const dup = db.prepare(
    'SELECT bet_id FROM bets WHERE round_id = ? AND user_id = ? AND color = ?'
  ).get(roundId, userId, color);
  if (dup) throw new Error('Already bet on this color this round');
  db.prepare('UPDATE users SET tokens = tokens - ? WHERE user_id = ?').run(amount, userId);
  db.prepare('INSERT INTO bets (round_id, user_id, color, amount) VALUES (?, ?, ?, ?)').run(roundId, userId, color, amount);
  db.prepare(
    'INSERT INTO token_transactions (user_id, amount, reason, ref_round_id) VALUES (?, ?, ?, ?)'
  ).run(userId, -amount, 'bet_placed', roundId);
  return db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(userId).tokens;
});

// ─── In-memory game state ────────────────────────────────────────────────────
let gameState = {
  status:     'waiting',
  roundId:    null,
  activeBets: [],
  diceResult: null,
  countdown:  0,
  autoRun:    true,
  players:    [],   // { socketId, userId, displayName, is_admin, startingTokens }
  bots:       [],   // { user_id, display_name }
};

let tickTimer    = null;
let autoRunTimer = null;

function getGameState() { return gameState; }
function totalCount() { return gameState.players.length + gameState.bots.length; }

// ─── Broadcasts ──────────────────────────────────────────────────────────────
function broadcastState(io) {
  const payload = {
    status:     gameState.status,
    roundId:    gameState.roundId,
    activeBets: gameState.activeBets,
    diceResult: gameState.diceResult,
    countdown:  gameState.countdown,
    autoRun:    gameState.autoRun,
    players:    gameState.players.map(p => ({
      userId: p.userId, displayName: p.displayName, is_admin: p.is_admin,
    })),
    bots:       gameState.bots,
    totalCount: totalCount(),
  };
  io.to(ROOM).emit('game:state', payload);
}

// Session leaderboard — real (non-bot, non-admin) players in room, net gain since join
function broadcastSessionLeaderboard(io) {
  const rows = gameState.players
    .filter(p => !p.is_admin)
    .map(p => {
      const current = db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(p.userId);
      const currentTokens = current ? current.tokens : p.startingTokens;
      return {
        userId:      p.userId,
        displayName: p.displayName,
        tokens:      currentTokens,
        sessionGain: currentTokens - p.startingTokens,
      };
    })
    .sort((a, b) => b.sessionGain - a.sessionGain)
    .map((r, i) => ({ ...r, rank: i + 1 }));

  io.to(ROOM).emit('session_leaderboard:updated', rows);
}

// ─── Round lifecycle ──────────────────────────────────────────────────────────
function beginNewRound(io) {
  if (gameState.status === 'countdown' || gameState.status === 'rolling') return;

  const result = db.prepare("INSERT INTO game_rounds (status) VALUES ('countdown')").run();

  gameState.status     = 'countdown';
  gameState.roundId    = result.lastInsertRowid;
  gameState.activeBets = [];
  gameState.diceResult = null;
  gameState.countdown  = COUNTDOWN_SECONDS;

  io.to(ROOM).emit('game:countdown_started', {
    roundId: gameState.roundId,
    seconds: COUNTDOWN_SECONDS,
  });

  for (const bot of gameState.bots) {
    scheduleBotBets(bot, gameState.roundId, getGameState, executePlaceBet, io);
  }

  if (_broadcastLobbyState) _broadcastLobbyState(io);
  startCountdownTick(io);
}

function startCountdownTick(io) {
  if (tickTimer) clearInterval(tickTimer);
  io.to(ROOM).emit('game:countdown_tick', { countdown: gameState.countdown });

  tickTimer = setInterval(() => {
    gameState.countdown -= 1;
    io.to(ROOM).emit('game:countdown_tick', { countdown: gameState.countdown });
    if (gameState.countdown <= 0) {
      clearInterval(tickTimer);
      tickTimer = null;
      triggerRoll(io);
    }
  }, 1000);
}

function triggerRoll(io) {
  if (gameState.status !== 'countdown') return;
  gameState.status = 'rolling';
  io.to(ROOM).emit('game:rolling', { roundId: gameState.roundId });
  if (_broadcastLobbyState) _broadcastLobbyState(io);
  setTimeout(() => resolveRound(io), 2500);
}

function resolveRound(io) {
  const diceResult = rollDice();
  const rawBets    = db.prepare(
    'SELECT bet_id, user_id, color, amount FROM bets WHERE round_id = ?'
  ).all(gameState.roundId);

  const resolvedBets  = calculatePayouts(rawBets, diceResult);
  const isAnyJackpot  = resolvedBets.some(b => b.isJackpot && b.payout > 0);
  const humanBotIds   = gameState.bots.map(b => b.user_id);

  const finishRound = db.transaction(() => {
    db.prepare(
      `UPDATE game_rounds SET status='finished', dice_result=?, rolled_at=datetime('now'), finished_at=datetime('now') WHERE round_id=?`
    ).run(JSON.stringify(diceResult), gameState.roundId);

    for (const bet of resolvedBets) {
      db.prepare('UPDATE bets SET payout_mult=?, payout_total=? WHERE bet_id=?').run(bet.mult, bet.payout, bet.bet_id);
      if (bet.payout > 0) {
        db.prepare('UPDATE users SET tokens = tokens + ? WHERE user_id = ?').run(bet.payout, bet.user_id);
        db.prepare(
          'INSERT INTO token_transactions (user_id, amount, reason, ref_round_id) VALUES (?, ?, ?, ?)'
        ).run(bet.user_id, bet.payout, 'bet_won', gameState.roundId);
      }
    }

    replenishBotTokens(humanBotIds);
  });

  finishRound();

  gameState.diceResult = diceResult;
  gameState.status     = 'finished';

  const winners = resolvedBets
    .filter(b => b.payout > 0)
    .map(b => {
      const u = db.prepare('SELECT display_name, tokens FROM users WHERE user_id = ?').get(b.user_id);
      return {
        userId: b.user_id, displayName: u.display_name, color: b.color,
        stake: b.amount, mult: b.mult, payout: b.payout, isJackpot: b.isJackpot,
        newBalance: u.tokens, isBot: humanBotIds.includes(b.user_id),
      };
    });

  io.to(ROOM).emit('game:result', { roundId: gameState.roundId, diceResult, winners, isJackpot: isAnyJackpot });

  // Notify each human player of their updated balance
  for (const bet of resolvedBets) {
    if (humanBotIds.includes(bet.user_id)) continue;
    const u = db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(bet.user_id);
    io.to(`user:${bet.user_id}`).emit('token:updated', {
      userId: bet.user_id, newBalance: u.tokens, delta: bet.payout > 0 ? bet.payout : 0,
    });
  }

  broadcastSessionLeaderboard(io);
  // Signal all clients (including dashboard) to refresh the overall leaderboard
  io.emit('leaderboard:updated');
  if (_broadcastLobbyState) _broadcastLobbyState(io);
  maybeAutoRun(io);
}

// Remove all bots when the last real player leaves — bots have no reason to stay
function clearBotsIfEmpty(io) {
  if (gameState.players.length === 0 && gameState.bots.length > 0) {
    gameState.bots = [];
    if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    broadcastState(io);
    if (_broadcastLobbyState) _broadcastLobbyState(io);
  }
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

// ─── Per-socket handlers ─────────────────────────────────────────────────────
function registerColorGameHandlers(io, socket, broadcastLobbyState) {
  _broadcastLobbyState = broadcastLobbyState;

  // Personal room — join on any page so token:updated always reaches the user
  socket.join(`user:${socket.user.userId}`);

  // ── Join game (client emits when opening the game page) ─────────────────
  socket.on('color_game:join', () => {
    socket.join(ROOM);

    const player = {
      socketId:       socket.id,
      userId:         socket.user.userId,
      displayName:    socket.user.displayName,
      is_admin:       socket.user.is_admin,
      startingTokens: 0,
    };

    const dbUser = db.prepare('SELECT display_name, tokens FROM users WHERE user_id = ?').get(socket.user.userId);
    if (dbUser) {
      player.displayName    = dbUser.display_name;
      player.startingTokens = dbUser.tokens;
    }

    // Dedup by userId — allow reconnect
    gameState.players = gameState.players.filter(p => p.userId !== socket.user.userId);
    gameState.players.push(player);

    // Send full current state to the joining player
    socket.emit('game:state', {
      status:     gameState.status,
      roundId:    gameState.roundId,
      activeBets: gameState.activeBets,
      diceResult: gameState.diceResult,
      countdown:  gameState.countdown,
      autoRun:    gameState.autoRun,
      players:    gameState.players.map(p => ({ userId: p.userId, displayName: p.displayName, is_admin: p.is_admin })),
      bots:       gameState.bots,
      totalCount: totalCount(),
    });

    broadcastState(io);
    broadcastLobbyState(io);
    maybeAutoRun(io);
  });

  // ── Leave game (client emits when navigating away) ───────────────────────
  socket.on('color_game:leave', () => {
    gameState.players = gameState.players.filter(p => p.socketId !== socket.id);
    socket.leave(ROOM);
    clearBotsIfEmpty(io);
    broadcastState(io);
    broadcastLobbyState(io);
    if (autoRunTimer && totalCount() < MIN_FOR_AUTO) {
      clearTimeout(autoRunTimer);
      autoRunTimer = null;
    }
  });

  // ── Admin: start round manually ──────────────────────────────────────────
  socket.on('color_game:start_round', () => {
    if (!socket.user.is_admin) return socket.emit('error', { message: 'Admin only' });
    if (gameState.status === 'countdown' || gameState.status === 'rolling') {
      return socket.emit('error', { message: 'Round already in progress' });
    }
    if (tickTimer)    { clearInterval(tickTimer);  tickTimer = null; }
    if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    beginNewRound(io);
  });

  // ── Admin: toggle auto-run ───────────────────────────────────────────────
  socket.on('color_game:toggle_auto_run', () => {
    if (!socket.user.is_admin) return socket.emit('error', { message: 'Admin only' });
    gameState.autoRun = !gameState.autoRun;
    if (gameState.autoRun) {
      maybeAutoRun(io);
    } else {
      if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    }
    broadcastState(io);
  });

  // ── Player: place bet ────────────────────────────────────────────────────
  socket.on('color_game:place_bet', ({ color, amount }) => {
    const VALID = ['red', 'blue', 'yellow', 'green', 'white', 'pink'];
    if (gameState.status !== 'countdown')
      return socket.emit('error', { message: 'Betting is closed' });
    if (!VALID.includes(color) || !Number.isInteger(amount) || amount < 1)
      return socket.emit('error', { message: 'Invalid bet' });

    try {
      const newBalance = executePlaceBet(socket.user.userId, color, amount, gameState.roundId);
      const dbUser2 = db.prepare('SELECT display_name FROM users WHERE user_id = ?').get(socket.user.userId);

      gameState.activeBets.push({
        userId: socket.user.userId,
        displayName: dbUser2.display_name,
        color,
        amount,
        isBot: false,
      });

      io.to(ROOM).emit('game:bet_placed', {
        userId: socket.user.userId,
        displayName: dbUser2.display_name,
        color,
        amount,
      });

      socket.emit('token:updated', {
        userId: socket.user.userId,
        newBalance,
        delta: -amount,
      });
    } catch (err) {
      socket.emit('error', { message: err.message });
    }
  });

  // ── Anyone: add a bot ────────────────────────────────────────────────────
  socket.on('color_game:add_bot', () => {
    if (gameState.bots.length >= MAX_BOTS)
      return socket.emit('error', { message: `Max ${MAX_BOTS} bots per room` });

    const all  = getAllBotUsers();
    const used = new Set(gameState.bots.map(b => b.user_id));
    const next = all.find(b => !used.has(b.user_id));
    if (!next) return socket.emit('error', { message: 'No more bots available' });

    gameState.bots.push(next);
    broadcastState(io);
    broadcastLobbyState(io);
    maybeAutoRun(io);
  });

  // ── Anyone: remove a bot ─────────────────────────────────────────────────
  socket.on('color_game:remove_bot', ({ botId }) => {
    gameState.bots = gameState.bots.filter(b => b.user_id !== botId);
    broadcastState(io);
    broadcastLobbyState(io);
  });

  // ── Admin: grant tokens ──────────────────────────────────────────────────
  socket.on('color_game:grant_tokens', ({ targetUserId, amount }) => {
    if (!socket.user.is_admin) return socket.emit('error', { message: 'Admin only' });
    const amt = parseInt(amount, 10);
    if (isNaN(amt) || amt <= 0) return socket.emit('error', { message: 'Invalid amount' });

    const u = db.prepare('SELECT user_id FROM users WHERE user_id = ?').get(targetUserId);
    if (!u) return socket.emit('error', { message: 'User not found' });

    db.prepare('UPDATE users SET tokens = tokens + ? WHERE user_id = ?').run(amt, targetUserId);
    db.prepare('INSERT INTO token_transactions (user_id, amount, reason) VALUES (?, ?, ?)').run(targetUserId, amt, 'admin_grant');

    const newBalance = db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(targetUserId).tokens;
    io.to(`user:${targetUserId}`).emit('token:updated', { userId: targetUserId, newBalance, delta: amt });
    socket.emit('grant_success', { targetUserId, amount: amt, newBalance });
    io.emit('leaderboard:updated');
  });

  // ── Disconnect ───────────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    gameState.players = gameState.players.filter(p => p.socketId !== socket.id);
    clearBotsIfEmpty(io);
    broadcastState(io);
    broadcastLobbyState(io);
    if (autoRunTimer && totalCount() < MIN_FOR_AUTO) {
      clearTimeout(autoRunTimer);
      autoRunTimer = null;
    }
  });
}

// Expose current state for lobby reads
function getColorGamePublicState() {
  return {
    id:          'color-game',
    name:        'Color Game',
    icon:        '🎲',
    description: 'Filipino perya dice game — bet on colors, win big!',
    status:      gameState.status,
    playerCount: gameState.players.length,
    botCount:    gameState.bots.length,
    totalCount:  totalCount(),
    autoRun:     gameState.autoRun,
  };
}

module.exports = { registerColorGameHandlers, getColorGamePublicState };
