import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bot, Trophy, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useCrashState } from '../hooks/useCrashState';
import socket from '../lib/socket';

function MultiplierDisplay({ mult, status }) {
  const crashed = status === 'crashed';
  const running = status === 'running';
  const color = crashed ? '#ef4444' : running && mult > 5 ? '#eab308' : running ? '#22c55e' : '#94a3b8';
  return (
    <div className="flex flex-col items-center justify-center py-10"
      style={{ background: 'linear-gradient(180deg, #050312 0%, #0d0826 100%)', borderRadius: 12 }}>
      {crashed ? (
        <div className="text-red-400 text-lg font-bold mb-1">💥 CRASHED!</div>
      ) : running ? (
        <div className="text-green-400 text-xs font-bold mb-1 animate-pulse">📈 FLYING</div>
      ) : null}
      <div className="font-black tabular-nums transition-none" style={{ fontSize: 72, color, textShadow: `0 0 30px ${color}88` }}>
        {mult.toFixed(2)}×
      </div>
      {status === 'waiting' && <div className="text-slate-500 text-sm mt-2">Waiting for next round…</div>}
      {status === 'betting' && <div className="text-blue-300 text-sm mt-2 animate-pulse">Place your bets!</div>}
    </div>
  );
}

export default function Crash({ user, onTokenUpdate }) {
  const [betAmount, setBetAmount] = useState(20);
  const [myBetPlaced, setMyBetPlaced] = useState(false);
  const [myCashedOut, setMyCashedOut] = useState(false);

  useEffect(() => {
    socket.emit('crash:join');
    socket.emit('lobby:enter_game', { gameId: 'crash' });
    return () => { socket.emit('crash:leave'); socket.emit('lobby:leave_game'); };
  }, []);

  const handleResult = useCallback((data) => {
    const myBet = data.bets?.find(b => b.userId === user.user_id);
    if (myBet?.cashedOut) {
      toast.success(`💰 Cashed out at ${myBet.cashoutMult}× — +${Math.floor(myBet.amount * myBet.cashoutMult)} tokens!`, { duration: 4000 });
    } else if (myBet) {
      toast.error(`💥 Crashed at ${data.crashPoint}× — Lost ${myBet.amount} tokens`, { duration: 4000 });
    } else {
      toast(`💥 Crashed at ${data.crashPoint}×`, { duration: 3000 });
    }
    setTimeout(() => { setMyBetPlaced(false); setMyCashedOut(false); }, 500);
  }, [user.user_id]);

  const handleTokenUpdate = useCallback((data) => {
    if (data.userId === user.user_id) onTokenUpdate(data.newBalance);
  }, [user.user_id, onTokenUpdate]);

  const gameState = useCrashState({ onResult: handleResult, onTokenUpdate: handleTokenUpdate });

  const myBet = gameState.activeBets.find(b => b.userId === user.user_id);
  const myCurrentPayout = myBet && !myBet.cashedOut && gameState.status === 'running'
    ? Math.floor(myBet.amount * gameState.currentMult) : null;

  const statusBadge = {
    waiting: { label: 'Waiting',      cls: 'bg-slate-700 text-slate-300' },
    betting: { label: 'Place Bets!',  cls: 'bg-blue-900/60 text-blue-300 animate-pulse' },
    running: { label: 'Flying! 📈',   cls: 'bg-green-900/60 text-green-300 animate-pulse' },
    crashed: { label: 'Crashed! 💥',  cls: 'bg-red-900/60 text-red-300' },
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
              style={{ background: 'linear-gradient(135deg, #0d1a00, #1a3300)' }}>
              <div className="flex items-center gap-2">
                <span className="text-2xl">📈</span>
                <div>
                  <h1 className="text-lg font-black text-white tracking-wide">CRASH!</h1>
                  <p className="text-xs text-green-400/70">Cash out before it crashes!</p>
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
              {/* Recent crashes */}
              {gameState.recentCrashes.length > 0 && (
                <div className="flex gap-1.5 mb-4 flex-wrap">
                  {gameState.recentCrashes.map((c, i) => (
                    <span key={i} className="text-xs font-bold px-2 py-1 rounded"
                      style={{ background: c < 1.5 ? '#7f1d1d55' : c < 3 ? '#78350f55' : '#14532d55', color: c < 1.5 ? '#fca5a5' : c < 3 ? '#fcd34d' : '#86efac' }}>
                      {c.toFixed(2)}×
                    </span>
                  ))}
                </div>
              )}

              {/* Betting countdown */}
              {gameState.status === 'betting' && (
                <div className="mb-4">
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Betting closes in…</span><span className="font-bold text-white">{gameState.countdown}s</span>
                  </div>
                  <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-500 rounded-full transition-all duration-1000"
                      style={{ width: `${(gameState.countdown / 10) * 100}%` }} />
                  </div>
                </div>
              )}

              {/* Multiplier */}
              <MultiplierDisplay mult={gameState.currentMult} status={gameState.status} />

              {/* Your bet info */}
              {myBet && (
                <div className="mt-3 p-3 rounded-xl text-center"
                  style={{ background: myBet.cashedOut ? 'rgba(34,197,94,0.1)' : gameState.status === 'crashed' ? 'rgba(239,68,68,0.1)' : 'rgba(255,255,255,0.05)', border: myBet.cashedOut ? '1px solid rgba(34,197,94,0.3)' : gameState.status === 'crashed' ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(255,255,255,0.1)' }}>
                  {myBet.cashedOut ? (
                    <span className="text-green-400 font-bold text-sm">✓ Cashed out at {myBet.cashoutMult}×</span>
                  ) : gameState.status === 'crashed' ? (
                    <span className="text-red-400 font-bold text-sm">💥 Lost {myBet.amount} tokens</span>
                  ) : (
                    <div>
                      <span className="text-slate-400 text-sm">Bet: {myBet.amount} tokens</span>
                      {myCurrentPayout && <span className="text-green-400 font-black text-lg ml-3">→ {myCurrentPayout}</span>}
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="mt-4 space-y-3">
                {gameState.status === 'betting' && !myBet && (
                  <div className="flex gap-3">
                    <input type="number" min={1} value={betAmount}
                      onChange={e => setBetAmount(Math.max(1, parseInt(e.target.value) || 1))}
                      className="flex-1 bg-perya-bg border border-perya-border rounded-lg px-3 py-2.5 text-white text-center font-bold focus:outline-none focus:border-perya-gold" />
                    <div className="flex gap-1">
                      {[10,25,50,100].map(n => (
                        <button key={n} onClick={() => setBetAmount(n)}
                          className="px-3 py-2 text-xs font-bold bg-perya-bg border border-perya-border rounded-lg text-slate-300 hover:border-perya-gold transition-colors">{n}</button>
                      ))}
                    </div>
                    <button onClick={() => { socket.emit('crash:place_bet', { amount: betAmount }); setMyBetPlaced(true); }}
                      className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-lg transition-colors">BET!</button>
                  </div>
                )}

                {gameState.status === 'running' && myBet && !myBet.cashedOut && (
                  <button onClick={() => socket.emit('crash:cash_out')}
                    className="w-full py-4 font-black text-xl rounded-xl transition-all animate-pulse"
                    style={{ background: 'linear-gradient(135deg, #16a34a, #15803d)', color: 'white', boxShadow: '0 0 30px rgba(34,197,94,0.5)' }}>
                    💰 CASH OUT — {myCurrentPayout} tokens ({gameState.currentMult}×)
                  </button>
                )}

                {!!user.is_admin && (
                  <div className="flex gap-3">
                    <button onClick={() => socket.emit('crash:start_round')}
                      disabled={gameState.status === 'betting' || gameState.status === 'running'}
                      className="px-4 py-2 text-sm font-bold bg-purple-600 hover:bg-purple-500 text-white rounded-lg disabled:opacity-40 transition-colors">
                      Start Round
                    </button>
                    <button onClick={() => socket.emit('crash:toggle_auto_run')}
                      className={`px-4 py-2 text-sm font-bold rounded-lg transition-colors ${gameState.autoRun ? 'bg-green-700 text-white' : 'bg-slate-700 text-slate-300'}`}>
                      Auto: {gameState.autoRun ? 'ON' : 'OFF'}
                    </button>
                  </div>
                )}
              </div>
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
                <div className="w-6 h-6 rounded-full bg-green-700 flex items-center justify-center text-xs font-bold text-white">{p.displayName[0]}</div>
                <span className="text-slate-300 truncate">{p.displayName}{p.userId === user.user_id ? ' (you)' : ''}</span>
                {p.is_admin && <span className="text-yellow-400 text-xs">👑</span>}
              </div>
            ))}
            {gameState.bots.map(b => (
              <div key={b.user_id} className="flex items-center gap-2 py-1.5 text-sm">
                <div className="w-6 h-6 rounded-full bg-purple-700 flex items-center justify-center"><Bot size={12} className="text-purple-300" /></div>
                <span className="text-purple-300 truncate">{b.display_name}</span>
              </div>
            ))}
          </div>

          {/* Bots */}
          <div className="bg-perya-card border border-perya-border rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-slate-300">Bots ({gameState.bots.length}/5)</span>
              <button onClick={() => socket.emit('crash:add_bot')} disabled={gameState.bots.length >= 5}
                className="text-xs px-2 py-1 bg-purple-700 hover:bg-purple-600 text-white rounded disabled:opacity-40 transition-colors">+ Add Bot</button>
            </div>
            {gameState.totalCount < 3 && <p className="text-xs text-orange-400">Add {3 - gameState.totalCount} more to enable auto-run</p>}
            {gameState.bots.map(b => (
              <div key={b.user_id} className="flex items-center justify-between py-1">
                <span className="text-xs text-purple-300">{b.display_name}</span>
                <button onClick={() => socket.emit('crash:remove_bot', { botId: b.user_id })} className="text-xs text-red-400 hover:text-red-300">✕</button>
              </div>
            ))}
          </div>

          {/* Active bets */}
          <div className="bg-perya-card border border-perya-border rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-300 mb-3">Bets ({gameState.activeBets.length})</h3>
            {gameState.activeBets.length === 0 ? <p className="text-xs text-slate-500 text-center py-2">No bets yet</p> : (
              <div className="space-y-1.5">
                {gameState.activeBets.map((b, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 truncate max-w-[90px]">{b.displayName}</span>
                    {b.cashedOut ? (
                      <span className="text-green-400 font-bold">{b.cashoutMult}×</span>
                    ) : <span className="text-slate-500">—</span>}
                    <span className="text-perya-gold font-bold">{b.amount}</span>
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
