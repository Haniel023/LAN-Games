import { Users } from 'lucide-react';

const ROOM_LABELS = {
  lobby:       { label: 'Lobby',      cls: 'bg-slate-700 text-slate-300' },
  'color-game': { label: 'Color Game', cls: 'bg-purple-900/70 text-purple-300' },
};

export default function OnlinePlayersList({ players, currentUserId }) {
  if (!players || players.length === 0) {
    return (
      <div className="bg-perya-card border border-perya-border rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <Users size={15} className="text-slate-400" />
          <span className="text-sm font-bold text-slate-300">Online Players</span>
        </div>
        <p className="text-slate-500 text-sm">No one online yet…</p>
      </div>
    );
  }

  return (
    <div className="bg-perya-card border border-perya-border rounded-2xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="text-sm font-bold text-slate-300">Online Players</span>
        </div>
        <span className="text-xs text-slate-500">{players.length} online</span>
      </div>

      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
        {players.map(p => {
          const room  = ROOM_LABELS[p.currentRoom] || ROOM_LABELS.lobby;
          const isMe  = p.userId === currentUserId;
          return (
            <div
              key={p.userId}
              className={`flex items-center justify-between py-1.5 px-2 rounded-lg ${isMe ? 'bg-perya-border/50' : ''}`}
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white"
                  style={{ background: `hsl(${(p.userId * 47) % 360}, 60%, 45%)` }}
                >
                  {p.displayName?.[0]?.toUpperCase() || '?'}
                </div>
                <div>
                  <div className="flex items-center gap-1">
                    <span className="text-sm text-slate-200 font-medium">
                      {p.displayName}
                    </span>
                    {isMe && <span className="text-[9px] text-slate-500">(you)</span>}
                    {p.is_admin && <span className="text-[9px] text-yellow-500">👑</span>}
                  </div>
                </div>
              </div>
              <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${room.cls}`}>
                {room.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
