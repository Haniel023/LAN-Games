import { useCallback, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { useGameState } from '../hooks/useGameState';
import socket from '../lib/socket';
import DiceDisplay from '../components/color-game/DiceDisplay';
import BettingPanel from '../components/color-game/BettingPanel';
import BettingCountdown from '../components/color-game/BettingCountdown';
import ActiveBetsList from '../components/color-game/ActiveBetsList';
import AdminControls from '../components/color-game/AdminControls';
import ResultBanner from '../components/color-game/ResultBanner';
import RoomInfo from '../components/color-game/RoomInfo';
import BotControls from '../components/color-game/BotControls';
import Leaderboard from '../components/color-game/Leaderboard';
import { PAYOUT_TABLE } from '../lib/constants';

export default function ColorGame({ user, onTokenUpdate }) {
  const [lastResult, setLastResult] = useState(null);

  // Join game room + notify lobby
  useEffect(() => {
    socket.emit('color_game:join');
    socket.emit('lobby:enter_game', { gameId: 'color-game' });
    return () => {
      socket.emit('color_game:leave');
      socket.emit('lobby:leave_game');
    };
  }, []);

  const handleResult = useCallback((result) => {
    setLastResult(result);
    const myWin = result.winners?.find(w => w.userId === user.user_id);
    if (myWin) {
      if (myWin.isJackpot) {
        toast.success(`🏆 JACKPOT! +${myWin.payout} tokens!`, { duration: 5000 });
      } else {
        toast.success(`🎉 +${myWin.payout} tokens!`);
      }
    }
  }, [user.user_id]);

  const handleTokenUpdate = useCallback((data) => {
    if (data.userId === user.user_id) {
      onTokenUpdate(data.newBalance);
    }
  }, [user.user_id, onTokenUpdate]);

  const gameState = useGameState({ onTokenUpdate: handleTokenUpdate, onResult: handleResult });

  const statusBadge = {
    waiting:   { label: 'Waiting',      cls: 'bg-slate-700 text-slate-300' },
    countdown: { label: 'Betting Open', cls: 'bg-green-900/60 text-green-300 animate-pulse' },
    rolling:   { label: 'Rolling…',     cls: 'bg-yellow-900/60 text-yellow-300 animate-pulse' },
    finished:  { label: 'Round Over',   cls: 'bg-blue-900/60 text-blue-300' },
  }[gameState.status] || { label: gameState.status, cls: 'bg-slate-700' };

  return (
    <div className="max-w-6xl mx-auto px-4 py-6">
      <ResultBanner result={lastResult} userId={user.user_id} onClose={() => setLastResult(null)} />

      {/* Back to lobby */}
      <div className="flex items-center gap-2 mb-4">
        <Link to="/dashboard"
          className="flex items-center gap-1.5 text-slate-400 hover:text-white text-sm transition-colors"
        >
          <ArrowLeft size={16} /> Back to Lobby
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Game board */}
        <div className="lg:col-span-2 space-y-4">
          {/* Admin controls */}
          {!!user.is_admin && (
            <AdminControls
              status={gameState.status}
              activeBets={gameState.activeBets}
              autoRun={gameState.autoRun}
              totalCount={gameState.totalCount || 0}
            />
          )}

          {/* Game card */}
          <div className="bg-perya-card border border-perya-border rounded-2xl overflow-hidden">
            <div className="px-5 py-4 flex items-center justify-between"
              style={{ background: 'linear-gradient(135deg, #1e1060 0%, #2d1a80 100%)' }}
            >
              <div className="flex items-center gap-2">
                <span className="text-2xl">🎲</span>
                <div>
                  <h1 className="text-lg font-black text-white tracking-wide">COLOR GAME</h1>
                  <p className="text-xs text-perya-gold/70">Perya — bet on the dice!</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {gameState.autoRun && (gameState.totalCount || 0) >= 3 && (
                  <span className="text-[10px] font-bold bg-green-900/50 text-green-400 border border-green-800 px-2 py-0.5 rounded-full">
                    AUTO
                  </span>
                )}
                <span className={`text-xs font-bold px-3 py-1 rounded-full ${statusBadge.cls}`}>
                  {statusBadge.label}
                </span>
              </div>
            </div>

            <div className="p-5">
              <BettingCountdown countdown={gameState.countdown} status={gameState.status} />

              <div className="rounded-xl py-4 mb-4"
                style={{ background: 'linear-gradient(180deg, #0a0620 0%, #150d40 100%)' }}
              >
                <DiceDisplay
                  diceResult={gameState.diceResult}
                  isRolling={gameState.status === 'rolling'}
                />
              </div>

              {/* Payout reference */}
              <div className="grid grid-cols-4 gap-1.5 mb-4">
                {PAYOUT_TABLE.map(p => (
                  <div key={p.matches}
                    className="text-center rounded-lg py-2 px-1"
                    style={{
                      background: p.matches === 3 ? 'rgba(234,179,8,0.15)' : 'rgba(255,255,255,0.04)',
                      border: p.matches === 3 ? '1px solid rgba(234,179,8,0.4)' : '1px solid rgba(255,255,255,0.06)',
                    }}
                  >
                    <div className="text-[10px] text-slate-500 mb-0.5">{p.label}</div>
                    <div className={`text-sm font-black ${p.matches === 3 ? 'text-yellow-400' : p.matches > 0 ? 'text-green-400' : 'text-red-400'}`}>
                      {p.matches === 0 ? 'LOSE' : p.matches === 3 ? '×6 🏆' : `×${p.mult + 1}`}
                    </div>
                  </div>
                ))}
              </div>

              <BettingPanel
                status={gameState.status}
                activeBets={gameState.activeBets}
                userTokens={user.tokens}
                userId={user.user_id}
              />
            </div>
          </div>
        </div>

        {/* Right: sidebar */}
        <div className="space-y-4">
          {/* Room info */}
          <RoomInfo
            players={gameState.players || []}
            bots={gameState.bots || []}
            currentUserId={user.user_id}
          />

          {/* Bot controls — any player can add bots */}
          <BotControls
            bots={gameState.bots || []}
            playerCount={gameState.players?.length || 0}
            autoRun={gameState.autoRun}
          />

          {/* Live bets */}
          <div className="bg-perya-card border border-perya-border rounded-xl p-4">
            <h3 className="text-sm font-bold text-slate-300 mb-3">
              Live Bets ({gameState.activeBets.length})
            </h3>
            <ActiveBetsList activeBets={gameState.activeBets} />
          </div>

          {/* Leaderboard */}
          <Leaderboard />
        </div>
      </div>
    </div>
  );
}
