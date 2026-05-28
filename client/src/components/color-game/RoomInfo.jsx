import { Users, Bot, Crown } from 'lucide-react';

export default function RoomInfo({ players = [], bots = [], currentUserId }) {
  return (
    <div className="bg-perya-card border border-perya-border rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Users size={14} className="text-slate-400" />
          <span className="text-sm font-bold text-slate-300">In Room</span>
        </div>
        <span className="text-xs text-slate-500">
          {players.length + bots.length} total
        </span>
      </div>

      <div className="space-y-1.5">
        {/* Human players */}
        {players.map(p => {
          const isMe = p.userId === currentUserId;
          return (
            <div key={p.userId} className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black text-white flex-shrink-0"
                style={{ background: `hsl(${(p.userId * 47) % 360}, 60%, 45%)` }}
              >
                {p.displayName?.[0]?.toUpperCase()}
              </div>
              <span className={`text-sm truncate ${isMe ? 'text-perya-gold font-bold' : 'text-slate-300'}`}>
                {p.displayName}
                {isMe && ' (you)'}
              </span>
              {p.is_admin && <Crown size={10} className="text-yellow-400 flex-shrink-0" />}
            </div>
          );
        })}

        {/* Bots */}
        {bots.map(bot => (
          <div key={bot.user_id} className="flex items-center gap-2 opacity-70">
            <div className="w-6 h-6 rounded-full bg-purple-900/80 border border-purple-700 flex items-center justify-center flex-shrink-0">
              <Bot size={10} className="text-purple-300" />
            </div>
            <span className="text-sm text-purple-300 truncate">{bot.display_name}</span>
            <span className="text-[9px] text-purple-500 ml-auto">BOT</span>
          </div>
        ))}
      </div>
    </div>
  );
}
