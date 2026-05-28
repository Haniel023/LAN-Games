import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bot, Trophy, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTriviaState } from '../hooks/useTriviaState';
import socket from '../lib/socket';

const DIFF_STYLES = {
  easy:       { label: 'Easy',       color: '#22c55e', bg: 'rgba(34,197,94,0.15)',   mult: '1.5×' },
  medium:     { label: 'Medium',     color: '#eab308', bg: 'rgba(234,179,8,0.15)',   mult: '2×'   },
  hard:       { label: 'Hard',       color: '#ef4444', bg: 'rgba(239,68,68,0.15)',   mult: '3×'   },
  impossible: { label: 'Impossible', color: '#a855f7', bg: 'rgba(168,85,247,0.15)', mult: '6×'   },
};

const OPTION_COLORS = {
  a: { base: '#3b82f6', bg: 'rgba(59,130,246,0.15)' },
  b: { base: '#22c55e', bg: 'rgba(34,197,94,0.15)' },
  c: { base: '#f97316', bg: 'rgba(249,115,22,0.15)' },
  d: { base: '#ec4899', bg: 'rgba(236,72,153,0.15)' },
};

export default function Trivia({ user, onTokenUpdate }) {
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [betAmount, setBetAmount] = useState(10);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    socket.emit('trivia:join');
    socket.emit('lobby:enter_game', { gameId: 'trivia' });
    return () => { socket.emit('trivia:leave'); socket.emit('lobby:leave_game'); };
  }, []);

  const handleReveal = useCallback((data) => {
    const mine = data.results?.find(r => r.userId === user.user_id);
    if (mine?.correct) toast.success(`🧠 Correct! +${mine.payout} tokens!`, { duration: 4000 });
    else if (mine) toast.error(`❌ Wrong! Lost ${mine.amount} tokens`, { duration: 3000 });
    setSubmitted(false);
    setSelectedAnswer(null);
  }, [user.user_id]);

  const handleTokenUpdate = useCallback((data) => {
    if (data.userId === user.user_id) onTokenUpdate(data.newBalance);
  }, [user.user_id, onTokenUpdate]);

  const gameState = useTriviaState({ onReveal: handleReveal, onTokenUpdate: handleTokenUpdate });

  const mySubmission = gameState.submissions.find(s => s.userId === user.user_id);
  const canSubmit    = gameState.status === 'question' && !mySubmission;
  const q            = gameState.question;
  const rev          = gameState.lastReveal;
  const diff         = q ? DIFF_STYLES[q.diff] : null;

  const handleSubmit = () => {
    if (!selectedAnswer || betAmount < 1) return;
    socket.emit('trivia:submit', { answer: selectedAnswer, amount: betAmount });
    setSubmitted(true);
  };

  const statusBadge = {
    waiting:  { label: 'Waiting',     cls: 'bg-slate-700 text-slate-300' },
    question: { label: 'Answer Now!', cls: 'bg-purple-900/60 text-purple-300 animate-pulse' },
    reveal:   { label: 'Revealed!',   cls: 'bg-blue-900/60 text-blue-300' },
  }[gameState.status] || { label: gameState.status, cls: 'bg-slate-700' };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="flex items-center gap-2 mb-4">
        <Link to="/dashboard" className="flex items-center gap-1.5 text-slate-400 hover:text-white text-sm transition-colors">
          <ArrowLeft size={16} /> Back to Lobby
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-perya-card border border-perya-border rounded-2xl overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 flex items-center justify-between"
              style={{ background: 'linear-gradient(135deg, #1a0a40, #2d1560)' }}>
              <div className="flex items-center gap-2">
                <span className="text-2xl">🧠</span>
                <div>
                  <h1 className="text-lg font-black text-white tracking-wide">TRIVIA BATTLE</h1>
                  <p className="text-xs text-purple-300/70">Answer to win — bet on your knowledge!</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {gameState.autoRun && gameState.totalCount >= 3 && (
                  <span className="text-[10px] font-bold bg-green-900/50 text-green-400 border border-green-800 px-2 py-0.5 rounded-full">AUTO</span>
                )}
                <span className={`text-xs font-bold px-3 py-1 rounded-full ${statusBadge.cls}`}>{statusBadge.label}</span>
              </div>
            </div>

            <div className="p-5">
              {/* Timer */}
              {gameState.status === 'question' && (
                <div className="mb-4">
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Time remaining</span><span className="font-bold text-white">{gameState.countdown}s</span>
                  </div>
                  <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-1000"
                      style={{ width: `${(gameState.countdown / 20) * 100}%`, background: gameState.countdown > 10 ? '#a855f7' : '#ef4444' }} />
                  </div>
                </div>
              )}

              {/* Question area */}
              {gameState.status === 'waiting' && !q && (
                <div className="text-center py-16 text-slate-500">
                  <div className="text-5xl mb-3">🧠</div>
                  <p>Waiting for next question…</p>
                </div>
              )}

              {q && (
                <div>
                  {/* Category + difficulty */}
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xs px-2 py-0.5 rounded bg-white/10 text-slate-300 capitalize">{q.cat}</span>
                    {diff && (
                      <span className="text-xs px-2 py-0.5 rounded font-bold capitalize"
                        style={{ background: diff.bg, color: diff.color, border: `1px solid ${diff.color}44` }}>
                        {diff.label} · {diff.mult} payout
                      </span>
                    )}
                  </div>

                  {/* Question text */}
                  <div className="text-white text-lg font-semibold mb-5 leading-relaxed">{q.q}</div>

                  {/* Answer options */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    {Object.entries(q.opts).map(([key, text]) => {
                      const c = OPTION_COLORS[key];
                      const isSelected = selectedAnswer === key;
                      const isCorrect  = rev?.correctAnswer === key;
                      const isWrong    = rev && selectedAnswer === key && !isCorrect;
                      const showResult = gameState.status === 'reveal';
                      return (
                        <button key={key}
                          disabled={!canSubmit}
                          onClick={() => setSelectedAnswer(key)}
                          className="relative text-left rounded-xl px-4 py-3.5 transition-all duration-200 disabled:cursor-not-allowed"
                          style={{
                            background: showResult && isCorrect ? 'rgba(34,197,94,0.25)' : showResult && isWrong ? 'rgba(239,68,68,0.25)' : isSelected ? c.bg : 'rgba(255,255,255,0.04)',
                            border: `2px solid ${showResult && isCorrect ? '#22c55e' : showResult && isWrong ? '#ef4444' : isSelected ? c.base : 'rgba(255,255,255,0.08)'}`,
                          }}>
                          <span className="font-black mr-2" style={{ color: showResult && isCorrect ? '#22c55e' : showResult && isWrong ? '#ef4444' : isSelected ? c.base : '#64748b' }}>
                            {key.toUpperCase()}.
                          </span>
                          <span className="text-white text-sm">{text}</span>
                          {showResult && isCorrect && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-green-400">✓</span>}
                          {showResult && isWrong   && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-red-400">✗</span>}
                        </button>
                      );
                    })}
                  </div>

                  {/* Bet + submit */}
                  {canSubmit && (
                    <div className="flex gap-3 mt-4">
                      <input type="number" min={1} value={betAmount}
                        onChange={e => setBetAmount(Math.max(1, parseInt(e.target.value) || 1))}
                        className="w-28 bg-perya-bg border border-perya-border rounded-lg px-3 py-2.5 text-white text-center font-bold focus:outline-none focus:border-perya-gold" />
                      <div className="flex gap-1">
                        {[10,25,50].map(n => (
                          <button key={n} onClick={() => setBetAmount(n)}
                            className="px-3 py-2 text-xs font-bold bg-perya-bg border border-perya-border rounded-lg text-slate-300 hover:border-perya-gold transition-colors">{n}</button>
                        ))}
                      </div>
                      <button onClick={handleSubmit} disabled={!selectedAnswer}
                        className="flex-1 py-2.5 font-black rounded-lg disabled:opacity-40 transition-colors"
                        style={{ background: selectedAnswer ? `linear-gradient(135deg, ${OPTION_COLORS[selectedAnswer]?.base}cc, ${OPTION_COLORS[selectedAnswer]?.base}88)` : '#374151', color: 'white' }}>
                        Lock In!
                      </button>
                    </div>
                  )}

                  {mySubmission && gameState.status === 'question' && (
                    <div className="mt-3 text-center text-sm text-purple-400">
                      ✓ Submitted {mySubmission.amount} tokens on option {selectedAnswer?.toUpperCase() || '?'} — waiting…
                    </div>
                  )}

                  {/* Reveal results */}
                  {gameState.status === 'reveal' && rev && (
                    <div className="mt-4 p-4 rounded-xl" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)' }}>
                      <div className="text-center mb-3 text-green-400 font-bold">
                        Correct: {q.opts[rev.correctAnswer]}
                      </div>
                      <div className="space-y-1">
                        {rev.results.filter(r => !r.isBot).map(r => (
                          <div key={r.userId} className="flex items-center justify-between text-xs">
                            <span className="text-slate-300">{r.displayName}</span>
                            <span className={`font-bold ${r.correct ? 'text-green-400' : 'text-red-400'}`}>
                              {r.correct ? `+${r.payout}` : `-${r.amount}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Admin controls */}
              {!!user.is_admin && (
                <div className="mt-4 flex gap-3">
                  <button onClick={() => socket.emit('trivia:start_round')}
                    disabled={gameState.status === 'question' || gameState.status === 'reveal'}
                    className="px-4 py-2 text-sm font-bold bg-purple-600 hover:bg-purple-500 text-white rounded-lg disabled:opacity-40 transition-colors">
                    Next Question
                  </button>
                  <button onClick={() => socket.emit('trivia:toggle_auto_run')}
                    className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors ${gameState.autoRun ? 'bg-green-700 text-white' : 'bg-slate-700 text-slate-300'}`}>
                    Auto: {gameState.autoRun ? 'ON' : 'OFF'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* In Room */}
          <div className="bg-perya-card border border-perya-border rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2"><Users size={14} className="text-perya-gold" /><span className="text-sm font-bold text-perya-gold">In Room</span></div>
              <span className="text-xs text-slate-400">{gameState.totalCount} total</span>
            </div>
            {gameState.players.map(p => (
              <div key={p.userId} className="flex items-center gap-2 py-1.5 text-sm">
                <div className="w-6 h-6 rounded-full bg-purple-700 flex items-center justify-center text-xs font-bold text-white">{p.displayName[0]}</div>
                <span className="text-slate-300 truncate">{p.displayName}{p.userId === user.user_id ? ' (you)' : ''}</span>
                {p.is_admin && <span className="text-yellow-400 text-xs">👑</span>}
              </div>
            ))}
            {gameState.bots.map(b => (
              <div key={b.user_id} className="flex items-center gap-2 py-1.5 text-sm">
                <div className="w-6 h-6 rounded-full bg-slate-700 flex items-center justify-center"><Bot size={12} className="text-slate-400" /></div>
                <span className="text-slate-400 truncate">{b.display_name}</span>
              </div>
            ))}
          </div>

          {/* Bots */}
          <div className="bg-perya-card border border-perya-border rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-slate-300">Bots ({gameState.bots.length}/5)</span>
              <button onClick={() => socket.emit('trivia:add_bot')} disabled={gameState.bots.length >= 5}
                className="text-xs px-2 py-1 bg-purple-700 hover:bg-purple-600 text-white rounded disabled:opacity-40 transition-colors">+ Add Bot</button>
            </div>
            {gameState.totalCount < 3 && <p className="text-xs text-orange-400">Add {3 - gameState.totalCount} more to enable auto-run</p>}
            {gameState.bots.map(b => (
              <div key={b.user_id} className="flex items-center justify-between py-1">
                <span className="text-xs text-slate-400">{b.display_name}</span>
                <button onClick={() => socket.emit('trivia:remove_bot', { botId: b.user_id })} className="text-xs text-red-400 hover:text-red-300">✕</button>
              </div>
            ))}
          </div>

          {/* Submissions */}
          <div className="bg-perya-card border border-perya-border rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-300 mb-3">Answers Locked ({gameState.submissions.length})</h3>
            {gameState.submissions.length === 0 ? <p className="text-xs text-slate-500 text-center py-2">None yet</p> : (
              <div className="space-y-1">
                {gameState.submissions.map((s, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 truncate">{s.displayName}</span>
                    <span className="text-perya-gold">{s.amount} 🔒</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Session leaderboard */}
          {gameState.leaderboard.length > 0 && (
            <div className="bg-perya-card border border-perya-border rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3"><Trophy size={14} className="text-perya-gold" /><span className="text-sm font-bold text-perya-gold">Session</span></div>
              {gameState.leaderboard.slice(0,8).map((r,i) => (
                <div key={r.userId} className="flex items-center justify-between text-xs py-0.5">
                  <span className="text-slate-400">{['🥇','🥈','🥉'][i] || r.rank}</span>
                  <span className="text-slate-300 truncate mx-2 flex-1">{r.displayName}</span>
                  <span className={`font-bold ${r.sessionGain > 0 ? 'text-green-400' : r.sessionGain < 0 ? 'text-red-400' : 'text-slate-400'}`}>{r.sessionGain > 0 ? '+' : ''}{r.sessionGain}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
