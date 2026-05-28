import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import api from '../../lib/api';
import socket from '../../lib/socket';

export default function OverallLeaderboard() {
  const [rows, setRows] = useState([]);

  function fetchLeaderboard() {
    api.get('/users/leaderboard').then(r => setRows(r.data)).catch(() => {});
  }

  useEffect(() => {
    fetchLeaderboard();
    socket.on('leaderboard:updated', fetchLeaderboard);
    return () => socket.off('leaderboard:updated', fetchLeaderboard);
  }, []);

  const medals = ['🥇', '🥈', '🥉'];

  return (
    <div className="bg-perya-card border border-perya-border rounded-xl p-4">
      <div className="flex items-center gap-2 mb-3">
        <Trophy size={16} className="text-perya-gold" />
        <h3 className="text-sm font-bold text-perya-gold">All-Time Leaderboard</h3>
      </div>
      {rows.length === 0 ? (
        <p className="text-slate-500 text-xs text-center py-2">No players yet</p>
      ) : (
        <div className="space-y-1.5">
          {rows.slice(0, 15).map((r, i) => (
            <div key={r.user_id} className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <span className="w-5 text-center text-xs">{medals[i] || `${r.rank}`}</span>
                <span className="text-slate-300 truncate max-w-[130px]">{r.display_name}</span>
              </div>
              <span className="text-perya-gold font-bold text-xs">{r.tokens.toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
