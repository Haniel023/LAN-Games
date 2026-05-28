import { motion } from 'framer-motion';

const TOTAL = 30;

export default function BettingCountdown({ countdown, status }) {
  if (status !== 'countdown') return null;

  const pct = (countdown / TOTAL) * 100;
  const urgent = countdown <= 10;

  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-1">
        <span className="text-sm text-slate-400">Betting closes in</span>
        <motion.span
          key={countdown}
          initial={{ scale: 1.3 }}
          animate={{ scale: 1 }}
          className={`font-bold text-lg ${urgent ? 'text-red-400' : 'text-perya-gold'}`}
        >
          {countdown}s
        </motion.span>
      </div>
      <div className="h-2 bg-perya-bg rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${urgent ? 'bg-red-500' : 'bg-perya-gold'}`}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.9, ease: 'linear' }}
        />
      </div>
    </div>
  );
}
