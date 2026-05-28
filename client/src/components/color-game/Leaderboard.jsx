import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import socket from '../../lib/socket';

export default function Leaderboard() {
  const [rows, setRows] = useState([]);

  useEffect(() => {
    function onUpdate(data) { setRows(data); }
    socket.on('session_leaderboard:updated', onUpdate);
    return () => socket.off('session_leaderboard:updated', onUpdate);
  }, []);

  if (rows.length === 0) return null;

  const medals = ['🥇', '🥈', '🥉'];

  return (
    <div className="bg-perya-card border border-perya-border rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Trophy size={16} className="text-perya-gold" />
        <h3 className="text-sm font-bold text-perya-gold">Session Leaderboard</h3>
      </div>
      <p className="text-[10px] text-slate-500 mb-2 uppercase tracking-widest">Net gain this session</p>
      <div className="space-y-1.5">
        {rows.slice(0, 10).map((r, i) => {
          const gain = r.sessionGain;
          return (
            <div key={r.userId} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span className="w-5 text-center text-xs">{medals[i] || `${r.rank}`}</span>
                <span className="text-slate-300 truncate max-w-[130px]">{r.displayName}</span>
              </div>
              <span className={`font-bold text-xs ${gain > 0 ? 'text-green-400' : gain < 0 ? 'text-red-400' : 'text-slate-400'}`}>
                {gain > 0 ? '+' : ''}{gain.toLocaleString()}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
