import { useEffect } from 'react';
import { Coins, Zap } from 'lucide-react';
import { useLobby } from '../hooks/useLobby';
import GameCard from '../components/lobby/GameCard';
import OnlinePlayersList from '../components/lobby/OnlinePlayersList';
import OverallLeaderboard from '../components/lobby/OverallLeaderboard';

export default function Dashboard({ user }) {
  const { games, onlinePlayers, enterGame, leaveGame } = useLobby();

  // Make sure we're marked as "in lobby" when on this page
  useEffect(() => {
    leaveGame();
  }, []);

  const playersInGames = onlinePlayers.filter(p => p.currentRoom !== 'lobby').length;

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Welcome banner */}
      <div className="mb-8 rounded-2xl overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #1e1060 0%, #2d1a80 60%, #3d1060 100%)' }}
      >
        <div className="px-6 py-7 flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-black text-white mb-1">
              Welcome back, <span className="text-perya-gold">{user.display_name}</span>! 👋
            </h1>
            <p className="text-slate-400 text-sm">
              {onlinePlayers.length} player{onlinePlayers.length !== 1 ? 's' : ''} online
              {playersInGames > 0 && ` · ${playersInGames} in game`}
            </p>
          </div>
          <div className="flex items-center gap-2 bg-black/30 border border-perya-gold/30 rounded-full px-4 py-2">
            <Coins size={16} className="text-perya-gold" />
            <span className="text-perya-gold font-black text-lg">{user.tokens?.toLocaleString()}</span>
            <span className="text-slate-400 text-sm">tokens</span>
          </div>
        </div>

        {/* Quick stats */}
        <div className="border-t border-white/10 grid grid-cols-3 divide-x divide-white/10">
          {[
            { label: 'Online Now',  value: onlinePlayers.length },
            { label: 'In Games',    value: playersInGames },
            { label: 'Games Available', value: games.length },
          ].map(s => (
            <div key={s.label} className="px-4 py-3 text-center">
              <div className="text-xl font-black text-white">{s.value}</div>
              <div className="text-[10px] text-slate-400 uppercase tracking-widest">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Games grid */}
        <div className="lg:col-span-2">
          <div className="flex items-center gap-2 mb-4">
            <Zap size={16} className="text-perya-gold" />
            <h2 className="font-bold text-white">Available Games</h2>
          </div>

          {games.length === 0 ? (
            <div className="bg-perya-card border border-perya-border rounded-2xl p-12 text-center">
              <div className="text-4xl mb-3">🎮</div>
              <p className="text-slate-400">Loading games…</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {games.map(game => (
                <GameCard
                  key={game.id}
                  game={game}
                  onJoin={enterGame}
                />
              ))}
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          <OnlinePlayersList players={onlinePlayers} currentUserId={user.user_id} />
          <OverallLeaderboard />
        </div>
      </div>
    </div>
  );
}
