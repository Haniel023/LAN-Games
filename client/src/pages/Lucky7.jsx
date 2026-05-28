import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Bot, Trophy, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { useLucky7State } from '../hooks/useLucky7State';
import socket from '../lib/socket';

const CHOICES = [
  { id: 'under', label: 'Under 7', sub: 'Total < 7', payout: '2×', color: '#3b82f6', glow: '#3b82f688' },
  { id: 'seven', label: 'Lucky 7!', sub: 'Total = 7', payout: '5×', color: '#eab308', glow: '#eab30888', jackpot: true },
  { id: 'over',  label: 'Over 7',  sub: 'Total > 7', payout: '2×', color: '#ef4444', glow: '#ef444488' },
];

function DieFace({ value, rolling }) {
  const dots = {
    1: [[50,50]], 2: [[25,25],[75,75]], 3: [[25,25],[50,50],[75,75]],
    4: [[25,25],[75,25],[25,75],[75,75]], 5: [[25,25],[75,25],[50,50],[25,75],[75,75]],
    6: [[25,25],[75,25],[25,50],[75,50],[25,75],[75,75]],
  };
  const positions = value ? (dots[value] || []) : [];
  return (
    <div className={`relative w-20 h-20 rounded-xl border-2 border-white/20 transition-all duration-200 ${rolling ? 'animate-spin' : ''}`}
      style={{ background: 'radial-gradient(circle at 35% 35%, #ffffff22, #1e1b4b)' }}
    >
      {positions.map(([x, y], i) => (
        <div key={i} className="absolute w-3.5 h-3.5 rounded-full bg-white shadow-md"
          style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%,-50%)' }} />
      ))}
      {!value && <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-2xl">?</div>}
    </div>
  );
}

export default function Lucky7({ user, onTokenUpdate }) {
  const [selectedChoice, setSelectedChoice] = useState(null);
  const [betAmount, setBetAmount] = useState(10);
  const [lastResult, setLastResult] = useState(null);
  const [mySubmitted, setMySubmitted] = useState(false);

  useEffect(() => {
    socket.emit('lucky7:join');
    socket.emit('lobby:enter_game', { gameId: 'lucky7' });
    return () => { socket.emit('lucky7:leave'); socket.emit('lobby:leave_game'); };
  }, []);

  const handleResult = useCallback((data) => {
    setLastResult(data);
    setMySubmitted(false);
    const mine = data.winners?.find(w => w.userId === user.user_id);
    if (mine) toast.success(`🎯 +${mine.payout} tokens!`, { duration: 4000 });
    else toast(`Dice: ${data.dice[0]} + ${data.dice[1]} = ${data.dice[0]+data.dice[1]} (${data.outcome})`, { duration: 3000 });
  }, [user.user_id]);

  const handleTokenUpdate = useCallback((data) => {
    if (data.userId === user.user_id) onTokenUpdate(data.newBalance);
  }, [user.user_id, onTokenUpdate]);

  const gameState = useLucky7State({ onResult: handleResult, onTokenUpdate: handleTokenUpdate });

  const placeBet = () => {
    if (!selectedChoice || betAmount < 1) return;
    socket.emit('lucky7:place_bet', { choice: selectedChoice, amount: betAmount });
    setMySubmitted(true);
  };

  const myBet = gameState.activeBets.find(b => b.userId === user.user_id && !b.isBot);
  const canBet = gameState.status === 'countdown' && !myBet;

  const statusBadge = {
    waiting:   { label: 'Waiting',      cls: 'bg-slate-700 text-slate-300' },
    countdown: { label: 'Betting Open', cls: 'bg-green-900/60 text-green-300 animate-pulse' },
    rolling:   { label: 'Rolling…',     cls: 'bg-yellow-900/60 text-yellow-300 animate-pulse' },
    finished:  { label: 'Round Over',   cls: 'bg-blue-900/60 text-blue-300' },
  }[gameState.status] || { label: gameState.status, cls: 'bg-slate-700' };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <div className="flex items-center gap-2 mb-4">
        <Link to="/dashboard" className="flex items-center gap-1.5 text-slate-400 hover:text-white text-sm transition-colors">
          <ArrowLeft size={16} /> Back to Lobby
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Game board */}
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-perya-card border border-perya-border rounded-2xl overflow-hidden">
            {/* Header */}
            <div className="px-5 py-4 flex items-center justify-between"
              style={{ background: 'linear-gradient(135deg, #1a2a60, #2a3a80)' }}>
              <div className="flex items-center gap-2">
                <span className="text-2xl">🎯</span>
                <div>
                  <h1 className="text-lg font-black text-white tracking-wide">LUCKY 7</h1>
                  <p className="text-xs text-blue-300/70">Roll 2 dice — Under, Seven, or Over!</p>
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
              {/* Countdown bar */}
              {gameState.status === 'countdown' && (
                <div className="mb-4">
                  <div className="flex justify-between text-xs text-slate-400 mb-1">
                    <span>Betting closes in…</span><span className="font-bold text-white">{gameState.countdown}s</span>
                  </div>
                  <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-green-500 rounded-full transition-all duration-1000"
                      style={{ width: `${(gameState.countdown / 20) * 100}%` }} />
                  </div>
                </div>
              )}

              {/* Dice display */}
              <div className="flex items-center justify-center gap-6 py-8"
                style={{ background: 'linear-gradient(180deg, #0a0620 0%, #150d40 100%)', borderRadius: 12 }}>
                <DieFace value={gameState.diceResult?.[0]} rolling={gameState.status === 'rolling'} />
                <div className="text-4xl font-black text-white">
                  {gameState.diceResult ? gameState.diceResult[0] + gameState.diceResult[1] : '?'}
                </div>
                <DieFace value={gameState.diceResult?.[1]} rolling={gameState.status === 'rolling'} />
              </div>

              {/* Result banner */}
              {gameState.status === 'finished' && gameState.outcome && (
                <div className="my-3 text-center py-3 rounded-xl"
                  style={{ background: gameState.outcome === 'seven' ? 'rgba(234,179,8,0.2)' : 'rgba(255,255,255,0.05)', border: gameState.outcome === 'seven' ? '1px solid rgba(234,179,8,0.5)' : '1px solid rgba(255,255,255,0.1)' }}>
                  <div className="text-2xl font-black" style={{ color: gameState.outcome === 'seven' ? '#eab308' : gameState.outcome === 'under' ? '#3b82f6' : '#ef4444' }}>
                    {gameState.outcome === 'seven' ? '🏆 LUCKY 7!' : gameState.outcome === 'under' ? 'UNDER' : 'OVER'}
                  </div>
                  <div className="text-slate-400 text-sm">{gameState.diceResult?.[0]} + {gameState.diceResult?.[1]} = {gameState.diceResult ? gameState.diceResult[0]+gameState.diceResult[1] : ''}</div>
                </div>
              )}

              {/* Bet choices */}
              <div className="grid grid-cols-3 gap-3 mt-4">
                {CHOICES.map(c => {
                  const active = selectedChoice === c.id;
                  const won = gameState.status === 'finished' && gameState.outcome === c.id;
                  return (
                    <button key={c.id}
                      disabled={!canBet}
                      onClick={() => setSelectedChoice(c.id)}
                      className="relative rounded-xl py-4 px-2 text-center transition-all duration-200 disabled:cursor-not-allowed"
                      style={{
                        background: active ? `linear-gradient(135deg, ${c.color}44, ${c.color}22)` : won ? `linear-gradient(135deg, ${c.color}33, ${c.color}11)` : 'rgba(255,255,255,0.04)',
                        border: `2px solid ${active ? c.color : won ? c.color+'88' : 'rgba(255,255,255,0.08)'}`,
                        boxShadow: active ? `0 0 20px ${c.glow}` : 'none',
                      }}>
                      {c.jackpot && <div className="text-xs font-bold text-yellow-400 mb-0.5">⭐ JACKPOT</div>}
                      <div className="text-base font-black text-white">{c.label}</div>
                      <div className="text-xs text-slate-400">{c.sub}</div>
                      <div className="text-lg font-black mt-1" style={{ color: c.color }}>{c.payout}</div>
                    </button>
                  );
                })}
              </div>

              {/* Bet input */}
              {canBet && (
                <div className="mt-4 flex gap-3">
                  <input type="number" min={1} value={betAmount}
                    onChange={e => setBetAmount(Math.max(1, parseInt(e.target.value) || 1))}
                    className="flex-1 bg-perya-bg border border-perya-border rounded-lg px-3 py-2.5 text-white text-center font-bold focus:outline-none focus:border-perya-gold" />
                  <div className="flex gap-1">
                    {[10,25,50,100].map(n => (
                      <button key={n} onClick={() => setBetAmount(n)}
                        className="px-3 py-2 text-xs font-bold bg-perya-bg border border-perya-border rounded-lg text-slate-300 hover:border-perya-gold hover:text-perya-gold transition-colors">{n}</button>
                    ))}
                  </div>
                  <button onClick={placeBet} disabled={!selectedChoice}
                    className="px-6 py-2.5 bg-perya-gold text-black font-black rounded-lg disabled:opacity-40 hover:bg-perya-gold-dark transition-colors">
                    BET!
                  </button>
                </div>
              )}
              {myBet && <div className="mt-3 text-center text-sm text-green-400">✓ Bet placed: {myBet.amount} tokens on {myBet.choice.toUpperCase()}</div>}
              {gameState.status === 'waiting' && <div className="mt-4 text-center text-slate-500 text-sm">⏳ Waiting for round to start…</div>}

              {/* Admin controls */}
              {!!user.is_admin && (
                <div className="mt-4 flex gap-3">
                  <button onClick={() => socket.emit('lucky7:start_round')}
                    disabled={gameState.status === 'countdown' || gameState.status === 'rolling'}
                    className="px-4 py-2 text-sm font-bold bg-purple-600 hover:bg-purple-500 text-white rounded-lg disabled:opacity-40 transition-colors">
                    Start Round
                  </button>
                  <button onClick={() => socket.emit('lucky7:toggle_auto_run')}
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
                <div className="w-6 h-6 rounded-full bg-blue-600 flex items-center justify-center text-xs font-bold text-white">{p.displayName[0]}</div>
                <span className="text-slate-300 truncate">{p.displayName}{p.userId === user.user_id ? ' (you)' : ''}</span>
                {p.is_admin && <span className="text-yellow-400 text-xs">👑</span>}
              </div>
            ))}
            {gameState.bots.map(b => (
              <div key={b.user_id} className="flex items-center gap-2 py-1.5 text-sm">
                <div className="w-6 h-6 rounded-full bg-purple-700 flex items-center justify-center"><Bot size={12} className="text-purple-300" /></div>
                <span className="text-purple-300 truncate">{b.display_name}</span>
                <span className="text-xs text-purple-500 ml-auto">BOT</span>
              </div>
            ))}
          </div>

          {/* Bots */}
          <div className="bg-perya-card border border-perya-border rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-slate-300">Bots ({gameState.bots.length}/5)</span>
              <button onClick={() => socket.emit('lucky7:add_bot')} disabled={gameState.bots.length >= 5}
                className="text-xs px-2 py-1 bg-purple-700 hover:bg-purple-600 text-white rounded disabled:opacity-40 transition-colors">+ Add Bot</button>
            </div>
            {gameState.totalCount < 3 && <p className="text-xs text-orange-400">Add {3 - gameState.totalCount} more to enable auto-run</p>}
            {gameState.bots.map(b => (
              <div key={b.user_id} className="flex items-center justify-between py-1">
                <span className="text-xs text-purple-300">{b.display_name}</span>
                <button onClick={() => socket.emit('lucky7:remove_bot', { botId: b.user_id })} className="text-xs text-red-400 hover:text-red-300">✕</button>
              </div>
            ))}
          </div>

          {/* Active bets */}
          <div className="bg-perya-card border border-perya-border rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-300 mb-3">Live Bets ({gameState.activeBets.length})</h3>
            {gameState.activeBets.length === 0 ? <p className="text-xs text-slate-500 text-center py-2">No bets yet</p> : (
              <div className="space-y-1.5">
                {gameState.activeBets.map((b, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 truncate max-w-[100px]">{b.displayName}</span>
                    <span className={`font-bold px-2 py-0.5 rounded text-xs ${b.choice === 'seven' ? 'bg-yellow-900/40 text-yellow-300' : b.choice === 'under' ? 'bg-blue-900/40 text-blue-300' : 'bg-red-900/40 text-red-300'}`}>{b.choice.toUpperCase()}</span>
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
