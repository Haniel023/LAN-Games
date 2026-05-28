import { Bot, Plus, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import socket from '../../lib/socket';
import toast from 'react-hot-toast';

const MAX_BOTS = 5;
const MIN_FOR_AUTO = 3;

export default function BotControls({ bots = [], playerCount = 0, autoRun }) {
  const total = playerCount + bots.length;
  const needMore = Math.max(0, MIN_FOR_AUTO - total);

  function addBot() {
    socket.emit('color_game:add_bot');
    socket.once('error', ({ message }) => toast.error(message));
  }

  function removeBot(botId) {
    socket.emit('color_game:remove_bot', { botId });
  }

  return (
    <div className="bg-perya-card border border-perya-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Bot size={14} className="text-purple-400" />
          <span className="text-sm font-bold text-slate-300">Bots</span>
          <span className="text-xs text-slate-500">({bots.length}/{MAX_BOTS})</span>
        </div>
        <button
          onClick={addBot}
          disabled={bots.length >= MAX_BOTS}
          className="flex items-center gap-1 text-xs bg-purple-900/60 hover:bg-purple-800/60 border border-purple-700/50 text-purple-300 px-2.5 py-1 rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Plus size={11} />
          Add Bot
        </button>
      </div>

      {/* Auto-run hint */}
      {needMore > 0 && (
        <p className="text-[11px] text-amber-400/80 mb-3 bg-amber-900/20 rounded-lg px-2.5 py-1.5">
          Add {needMore} more bot{needMore > 1 ? 's' : ''} to enable auto-run
        </p>
      )}

      {autoRun && total >= MIN_FOR_AUTO && (
        <p className="text-[11px] text-green-400/80 mb-3 bg-green-900/20 rounded-lg px-2.5 py-1.5">
          ✓ Auto-run active — game runs automatically
        </p>
      )}

      {/* Bot list */}
      <div className="space-y-1.5">
        <AnimatePresence>
          {bots.map(bot => (
            <motion.div
              key={bot.user_id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="flex items-center justify-between bg-purple-900/20 border border-purple-800/30 rounded-lg px-3 py-1.5"
            >
              <div className="flex items-center gap-2">
                <Bot size={12} className="text-purple-400" />
                <span className="text-sm text-purple-200">{bot.display_name}</span>
              </div>
              <button
                onClick={() => removeBot(bot.user_id)}
                className="text-slate-500 hover:text-red-400 transition-colors"
              >
                <X size={12} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
        {bots.length === 0 && (
          <p className="text-xs text-slate-500 text-center py-2">
            No bots added — tap "Add Bot" to fill empty seats
          </p>
        )}
      </div>
    </div>
  );
}
