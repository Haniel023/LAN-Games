const db = require('../db/database');
const { getRandomQuestion, checkAnswer, getPayoutMult } = require('../game/triviaQuestions');
const { getAllBotUsers, replenishBotTokens } = require('../game/botManager');

const QUESTION_SECONDS  = 20;
const REVEAL_SECONDS    = 5;
const AUTO_ROUND_DELAY  = 10000;
const MIN_FOR_AUTO      = 3;
const MAX_BOTS          = 5;
const ROOM              = 'trivia';

// Bot accuracy by difficulty
const BOT_ACCURACY = { easy: 0.70, medium: 0.50, hard: 0.30, impossible: 0.12 };

let _broadcastLobbyState = null;

// Players submit both answer + amount together
const executeSubmit = db.transaction((userId, answer, amount, roundId) => {
  const user = db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(userId);
  if (!user) throw new Error('User not found');
  if (user.tokens < amount) throw new Error('Insufficient tokens');
  const dup = db.prepare('SELECT bet_id FROM trivia_bets WHERE round_id = ? AND user_id = ?').get(roundId, userId);
  if (dup) throw new Error('Already submitted this round');
  db.prepare('UPDATE users SET tokens = tokens - ? WHERE user_id = ?').run(amount, userId);
  db.prepare('INSERT INTO trivia_bets (round_id, user_id, amount, answer) VALUES (?, ?, ?, ?)').run(roundId, userId, amount, answer);
  db.prepare('INSERT INTO token_transactions (user_id, amount, reason, ref_round_id) VALUES (?, ?, ?, ?)').run(userId, -amount, 'bet_placed', roundId);
  return db.prepare('SELECT tokens FROM users WHERE user_id = ?').get(userId).tokens;
});

let gameState = {
  status: 'waiting', roundId: null, currentQuestion: null,
  submissions: [], countdown: 0, autoRun: true,
  players: [], bots: [], recentQuestionIds: [],
};
let tickTimer = null;
let revealTimer = null;
let autoRunTimer = null;

function getGameState() { return gameState; }
function totalCount()   { return gameState.players.length + gameState.bots.length; }

function broadcastState(io) {
  // Never reveal the answer while question is active
  const q = gameState.currentQuestion;
  const safeQ = q ? { id: q.id, cat: q.cat, diff: q.diff, q: q.q, opts: q.opts } : null;
  io.to(ROOM).emit('trivia:state', {
    status: gameState.status, roundId: gameState.roundId, question: safeQ,
    submissions: gameState.submissions.map(s => ({ userId: s.userId, displayName: s.displayName, amount: s.amount })),
    countdown: gameState.countdown, autoRun: gameState.autoRun,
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
  io.to(ROOM).emit('trivia:leaderboard', rows);
}

function clearBotsIfEmpty(io) {
  if (gameState.players.length === 0 && gameState.bots.length > 0) {
    gameState.bots = [];
    if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    broadcastState(io);
    if (_broadcastLobbyState) _broadcastLobbyState(io);
  }
}

function scheduleBotAnswer(bot, roundId, question, io) {
  const delay = (3 + Math.random() * 14) * 1000;
  const amount = (Math.floor(Math.random() * 5) + 1) * 10;
  const accuracy = BOT_ACCURACY[question.diff] || 0.5;
  const isCorrect = Math.random() < accuracy;
  let answer;
  if (isCorrect) {
    answer = question.ans;
  } else {
    const wrong = Object.keys(question.opts).filter(k => k !== question.ans);
    answer = wrong[Math.floor(Math.random() * wrong.length)];
  }

  setTimeout(() => {
    const state = getGameState();
    if (state.status !== 'question' || state.roundId !== roundId) return;
    try {
      executeSubmit(bot.user_id, answer, amount, roundId);
      state.submissions.push({ userId: bot.user_id, displayName: bot.display_name, answer, amount, isBot: true });
      io.to(ROOM).emit('trivia:submission_received', { userId: bot.user_id, displayName: bot.display_name, amount });
    } catch { /* ignore */ }
  }, delay);
}

function beginNewRound(io) {
  if (gameState.status === 'question' || gameState.status === 'reveal') return;
  const question = getRandomQuestion(gameState.recentQuestionIds);
  gameState.recentQuestionIds = [question.id, ...gameState.recentQuestionIds].slice(0, 20);
  const r = db.prepare("INSERT INTO game_rounds (game_type, status) VALUES ('trivia', 'countdown')").run();
  gameState.status = 'question'; gameState.roundId = r.lastInsertRowid;
  gameState.currentQuestion = question; gameState.submissions = [];
  gameState.countdown = QUESTION_SECONDS;

  const safeQ = { id: question.id, cat: question.cat, diff: question.diff, q: question.q, opts: question.opts };
  io.to(ROOM).emit('trivia:question', { roundId: gameState.roundId, question: safeQ, seconds: QUESTION_SECONDS });

  for (const bot of gameState.bots) scheduleBotAnswer(bot, gameState.roundId, question, io);
  if (_broadcastLobbyState) _broadcastLobbyState(io);

  if (tickTimer) clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    gameState.countdown -= 1;
    io.to(ROOM).emit('trivia:tick', { countdown: gameState.countdown });
    if (gameState.countdown <= 0) { clearInterval(tickTimer); tickTimer = null; revealRound(io); }
  }, 1000);
}

function revealRound(io) {
  if (gameState.status !== 'question') return;
  gameState.status = 'reveal';
  const q   = gameState.currentQuestion;
  const mult = getPayoutMult(q.diff);
  const botIds = gameState.bots.map(b => b.user_id);

  const rawBets = db.prepare('SELECT bet_id, user_id, amount, answer FROM trivia_bets WHERE round_id = ?').all(gameState.roundId);

  db.transaction(() => {
    db.prepare(`UPDATE game_rounds SET status='finished', rolled_at=datetime('now'), finished_at=datetime('now') WHERE round_id=?`).run(gameState.roundId);
    for (const b of rawBets) {
      const correct = b.answer === q.ans ? 1 : 0;
      const payout  = correct ? Math.floor(b.amount * (mult + 1)) : 0;
      db.prepare('UPDATE trivia_bets SET is_correct=?, payout_mult=?, payout_total=? WHERE bet_id=?').run(correct, correct ? mult : 0, payout, b.bet_id);
      if (payout > 0) {
        db.prepare('UPDATE users SET tokens = tokens + ? WHERE user_id = ?').run(payout, b.user_id);
        db.prepare('INSERT INTO token_transactions (user_id, amount, reason, ref_round_id) VALUES (?, ?, ?, ?)').run(b.user_id, payout, 'bet_won', gameState.roundId);
      }
    }
    replenishBotTokens(botIds);
  })();

  const results = rawBets.map(b => {
    const correct = b.answer === q.ans;
    const payout  = correct ? Math.floor(b.amount * (mult + 1)) : 0;
    const u = db.prepare('SELECT display_name, tokens FROM users WHERE user_id = ?').get(b.user_id);
    return { userId: b.user_id, displayName: u.display_name, answer: b.answer, correct, amount: b.amount, payout, newBalance: u.tokens, isBot: botIds.includes(b.user_id) };
  });

  io.to(ROOM).emit('trivia:reveal', { roundId: gameState.roundId, correctAnswer: q.ans, question: q, mult, results });

  for (const r of results) {
    if (botIds.includes(r.userId)) continue;
    io.to(`user:${r.userId}`).emit('token:updated', { userId: r.userId, newBalance: r.newBalance, delta: r.payout > 0 ? r.payout : 0 });
  }

  broadcastSessionLeaderboard(io);
  io.emit('leaderboard:updated');
  if (_broadcastLobbyState) _broadcastLobbyState(io);

  revealTimer = setTimeout(() => { revealTimer = null; gameState.status = 'waiting'; maybeAutoRun(io); }, REVEAL_SECONDS * 1000);
}

function maybeAutoRun(io) {
  if (!gameState.autoRun) return;
  if (totalCount() < MIN_FOR_AUTO) return;
  if (autoRunTimer) clearTimeout(autoRunTimer);
  autoRunTimer = setTimeout(() => {
    if (gameState.status === 'question' || gameState.status === 'reveal') return;
    if (!gameState.autoRun || totalCount() < MIN_FOR_AUTO) return;
    beginNewRound(io);
  }, AUTO_ROUND_DELAY);
}

function registerTriviaHandlers(io, socket, broadcastLobbyState) {
  _broadcastLobbyState = broadcastLobbyState;

  socket.on('trivia:join', () => {
    socket.join(ROOM);
    const player = { socketId: socket.id, userId: socket.user.userId, displayName: socket.user.displayName, is_admin: socket.user.is_admin, startingTokens: 0 };
    const dbUser = db.prepare('SELECT display_name, tokens FROM users WHERE user_id = ?').get(socket.user.userId);
    if (dbUser) { player.displayName = dbUser.display_name; player.startingTokens = dbUser.tokens; }
    gameState.players = gameState.players.filter(p => p.userId !== socket.user.userId);
    gameState.players.push(player);
    const q = gameState.currentQuestion;
    const safeQ = q ? { id: q.id, cat: q.cat, diff: q.diff, q: q.q, opts: q.opts } : null;
    socket.emit('trivia:state', { status: gameState.status, roundId: gameState.roundId, question: safeQ, submissions: gameState.submissions.map(s => ({ userId: s.userId, displayName: s.displayName, amount: s.amount })), countdown: gameState.countdown, autoRun: gameState.autoRun, players: gameState.players.map(p => ({ userId: p.userId, displayName: p.displayName, is_admin: p.is_admin })), bots: gameState.bots, totalCount: totalCount() });
    broadcastState(io); broadcastLobbyState(io); maybeAutoRun(io);
  });

  socket.on('trivia:leave', () => {
    gameState.players = gameState.players.filter(p => p.socketId !== socket.id);
    socket.leave(ROOM); clearBotsIfEmpty(io); broadcastState(io); broadcastLobbyState(io);
    if (autoRunTimer && totalCount() < MIN_FOR_AUTO) { clearTimeout(autoRunTimer); autoRunTimer = null; }
  });

  socket.on('trivia:start_round', () => {
    if (!socket.user.is_admin) return socket.emit('error', { message: 'Admin only' });
    if (gameState.status === 'question' || gameState.status === 'reveal') return socket.emit('error', { message: 'Round in progress' });
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    beginNewRound(io);
  });

  socket.on('trivia:toggle_auto_run', () => {
    if (!socket.user.is_admin) return socket.emit('error', { message: 'Admin only' });
    gameState.autoRun = !gameState.autoRun;
    if (gameState.autoRun) maybeAutoRun(io);
    else if (autoRunTimer) { clearTimeout(autoRunTimer); autoRunTimer = null; }
    broadcastState(io);
  });

  socket.on('trivia:submit', ({ answer, amount }) => {
    if (gameState.status !== 'question') return socket.emit('error', { message: 'No active question' });
    if (!['a','b','c','d'].includes(answer)) return socket.emit('error', { message: 'Invalid answer' });
    if (!Number.isInteger(amount) || amount < 1) return socket.emit('error', { message: 'Invalid amount' });
    try {
      const newBalance = executeSubmit(socket.user.userId, answer, amount, gameState.roundId);
      const u = db.prepare('SELECT display_name FROM users WHERE user_id = ?').get(socket.user.userId);
      gameState.submissions.push({ userId: socket.user.userId, displayName: u.display_name, answer, amount, isBot: false });
      io.to(ROOM).emit('trivia:submission_received', { userId: socket.user.userId, displayName: u.display_name, amount });
      socket.emit('token:updated', { userId: socket.user.userId, newBalance, delta: -amount });
    } catch (err) { socket.emit('error', { message: err.message }); }
  });

  socket.on('trivia:add_bot', () => {
    if (gameState.bots.length >= MAX_BOTS) return socket.emit('error', { message: `Max ${MAX_BOTS} bots` });
    const used = new Set(gameState.bots.map(b => b.user_id));
    const next = getAllBotUsers().find(b => !used.has(b.user_id));
    if (!next) return socket.emit('error', { message: 'No more bots available' });
    gameState.bots.push(next); broadcastState(io); broadcastLobbyState(io); maybeAutoRun(io);
  });

  socket.on('trivia:remove_bot', ({ botId }) => {
    gameState.bots = gameState.bots.filter(b => b.user_id !== botId);
    broadcastState(io); broadcastLobbyState(io);
  });

  socket.on('disconnect', () => {
    gameState.players = gameState.players.filter(p => p.socketId !== socket.id);
    clearBotsIfEmpty(io); broadcastState(io); broadcastLobbyState(io);
    if (autoRunTimer && totalCount() < MIN_FOR_AUTO) { clearTimeout(autoRunTimer); autoRunTimer = null; }
  });
}

function getTriviaPublicState() {
  return { id: 'trivia', name: 'Trivia Battle', icon: '🧠', description: 'Answer questions across 7 categories — Easy to Impossible!', status: gameState.status, playerCount: gameState.players.length, botCount: gameState.bots.length, totalCount: totalCount(), autoRun: gameState.autoRun };
}

module.exports = { registerTriviaHandlers, getTriviaPublicState };
