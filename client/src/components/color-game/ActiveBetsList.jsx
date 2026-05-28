import { COLOR_MAP } from '../../lib/constants';

export default function ActiveBetsList({ activeBets }) {
  if (activeBets.length === 0) {
    return <p className="text-center text-slate-500 text-sm py-6">No bets yet</p>;
  }

  return (
    <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
      {activeBets.map((bet, i) => {
        const c = COLOR_MAP[bet.color] || {};
        return (
          <div
            key={i}
            className="flex items-center justify-between bg-perya-bg/60 rounded-lg px-3 py-2 text-sm"
          >
            <div className="flex items-center gap-2">
              <span>{c.emoji}</span>
              <span className="text-slate-300 truncate max-w-[120px]">{bet.displayName}</span>
            </div>
            <div className="flex items-center gap-2">
              <span
                className="text-xs px-2 py-0.5 rounded-full font-medium"
                style={{ backgroundColor: c.hex + '33', color: c.hex === '#f1f5f9' ? '#94a3b8' : c.hex }}
              >
                {c.label}
              </span>
              <span className="text-perya-gold font-bold">{bet.amount}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
