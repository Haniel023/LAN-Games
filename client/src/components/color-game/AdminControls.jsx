import { Play, Zap, ZapOff } from 'lucide-react';
import socket from '../../lib/socket';
import toast from 'react-hot-toast';

export default function AdminControls({ status, activeBets, autoRun, totalCount }) {
  const canStart = (status === 'waiting' || status === 'finished') && !autoRun;

  function startRound() {
    socket.emit('color_game:start_round');
    socket.once('error', ({ message }) => toast.error(message));
  }

  function toggleAutoRun() {
    socket.emit('color_game:toggle_auto_run');
  }

  return (
    <div className="bg-yellow-900/30 border border-yellow-700/50 rounded-xl p-4 mb-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <p className="text-yellow-400 font-bold text-sm">Admin Controls</p>
          <p className="text-slate-400 text-xs mt-0.5">
            {status === 'countdown' && `${activeBets.length} bet(s) placed`}
            {status === 'rolling'   && 'Rolling dice…'}
            {status === 'finished'  && (autoRun ? `Next round starting in ~8s…` : 'Round finished')}
            {status === 'waiting'   && (autoRun
              ? `Auto-run ON — need ${Math.max(0, 3 - totalCount)} more player(s)`
              : 'Manual mode — click Start to begin')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Auto-run toggle */}
          <button
            onClick={toggleAutoRun}
            className={`flex items-center gap-1.5 text-xs px-3 py-2 rounded-lg border font-bold transition-colors ${
              autoRun
                ? 'bg-green-900/40 border-green-700 text-green-300 hover:bg-green-900/60'
                : 'bg-slate-800 border-slate-600 text-slate-400 hover:border-yellow-700 hover:text-yellow-400'
            }`}
          >
            {autoRun ? <Zap size={13} /> : <ZapOff size={13} />}
            {autoRun ? 'Auto-Run ON' : 'Auto-Run OFF'}
          </button>

          {/* Manual start — only visible when auto-run is off */}
          {!autoRun && (
            <button
              onClick={startRound}
              disabled={!canStart}
              className="flex items-center gap-2 bg-yellow-500 hover:bg-yellow-400 disabled:opacity-40 text-black font-bold px-4 py-2 rounded-lg transition-colors"
            >
              <Play size={14} />
              Start Round
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
