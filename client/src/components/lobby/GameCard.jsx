import { useNavigate } from 'react-router-dom';
import { Users, Bot, ChevronRight } from 'lucide-react';
import { motion } from 'framer-motion';

const STATUS_STYLE = {
  waiting:   { label: 'Waiting',      cls: 'bg-slate-700/80 text-slate-300' },
  countdown: { label: 'Betting Open', cls: 'bg-green-900/80 text-green-300 animate-pulse' },
  rolling:   { label: 'Rolling…',     cls: 'bg-yellow-900/80 text-yellow-300 animate-pulse' },
  finished:  { label: 'Round Over',   cls: 'bg-blue-900/80 text-blue-300' },
};

export default function GameCard({ game, onJoin }) {
  const navigate = useNavigate();
  const badge    = STATUS_STYLE[game.status] || STATUS_STYLE.waiting;

  function handleJoin() {
    onJoin?.(game.id);
    navigate(`/games/${game.id}`);
  }

  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -2 }}
      className="bg-perya-card border border-perya-border rounded-2xl overflow-hidden cursor-pointer group"
      onClick={handleJoin}
    >
      {/* Top accent */}
      <div className="h-1.5 w-full"
        style={{ background: 'linear-gradient(90deg, #7c3aed, #f5c542, #ec4899)' }}
      />

      <div className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center text-3xl"
              style={{ background: 'linear-gradient(135deg, #1e1060, #2d1a80)' }}
            >
              {game.icon}
            </div>
            <div>
              <h3 className="font-bold text-white text-lg leading-tight">{game.name}</h3>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full mt-0.5 inline-block ${badge.cls}`}>
                {badge.label}
              </span>
            </div>
          </div>
          <ChevronRight size={20} className="text-slate-600 group-hover:text-perya-gold transition-colors mt-1" />
        </div>

        <p className="text-slate-400 text-sm mb-4 leading-relaxed">{game.description}</p>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 text-sm">
            <Users size={14} className="text-slate-400" />
            <span className="text-slate-300">
              <span className="font-bold text-white">{game.playerCount}</span> player{game.playerCount !== 1 ? 's' : ''}
            </span>
          </div>
          {game.botCount > 0 && (
            <div className="flex items-center gap-1.5 text-sm">
              <Bot size={14} className="text-purple-400" />
              <span className="text-purple-300">
                <span className="font-bold">{game.botCount}</span> bot{game.botCount !== 1 ? 's' : ''}
              </span>
            </div>
          )}
          {game.autoRun && game.totalCount >= 3 && (
            <span className="text-[10px] bg-green-900/50 text-green-400 border border-green-800 px-2 py-0.5 rounded-full font-medium ml-auto">
              AUTO
            </span>
          )}
        </div>

        <button
          onClick={handleJoin}
          className="mt-4 w-full py-2.5 rounded-xl bg-perya-gold hover:bg-perya-gold-dark text-black font-bold text-sm transition-colors"
        >
          Join Game →
        </button>
      </div>
    </motion.div>
  );
}
