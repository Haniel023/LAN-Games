import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState } from 'react';
import DiceFace from './DiceFace';
import { COLOR_MAP } from '../../lib/constants';

export default function ResultBanner({ result, userId, onClose }) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!result) return;
    setVisible(true);
    const t = setTimeout(() => { setVisible(false); onClose?.(); }, 6000);
    return () => clearTimeout(t);
  }, [result]);

  if (!result || !visible) return null;

  const myWin = result.winners?.find(w => w.userId === userId);
  const isJackpot = result.isJackpot && myWin?.isJackpot;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
        onClick={() => { setVisible(false); onClose?.(); }}
      >
        <motion.div
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0 }}
          transition={{ type: 'spring', damping: 12 }}
          className={`
            w-full max-w-md rounded-2xl p-8 text-center border-2
            ${isJackpot ? 'bg-yellow-900/90 border-yellow-400 animate-pulse-gold'
             : myWin ? 'bg-green-900/90 border-green-400'
             : 'bg-perya-card border-perya-border'}
          `}
          onClick={e => e.stopPropagation()}
        >
          {isJackpot && (
            <motion.div
              animate={{ rotate: [0, -10, 10, -10, 10, 0] }}
              transition={{ duration: 0.6 }}
              className="text-5xl mb-2"
            >
              🏆
            </motion.div>
          )}

          <h2 className={`text-3xl font-bold mb-1 ${isJackpot ? 'text-yellow-400' : myWin ? 'text-green-400' : 'text-slate-300'}`}>
            {isJackpot ? 'JACKPOT!!!' : myWin ? '🎉 You Won!' : 'Better luck next time'}
          </h2>

          {myWin && (
            <p className="text-lg text-white mb-4">
              +{myWin.payout.toLocaleString()} tokens
              {myWin.mult > 0 && <span className="text-slate-400 text-sm ml-1">({myWin.mult + 1}× your bet)</span>}
            </p>
          )}
          {!myWin && result.winners?.length > 0 && (
            <p className="text-slate-400 text-sm mb-4">
              {result.winners.length} player(s) won this round
            </p>
          )}

          {/* Dice result */}
          <div className="flex justify-center gap-3 my-4">
            {result.diceResult?.map((color, i) => (
              <DiceFace key={i} color={color} size="lg" />
            ))}
          </div>

          {/* Winners list */}
          {result.winners?.length > 0 && (
            <div className="mt-4 text-left space-y-1">
              <p className="text-xs text-slate-400 mb-2 text-center">Winners</p>
              {result.winners.map((w, i) => (
                <div key={i} className="flex items-center justify-between text-sm bg-white/5 rounded-lg px-3 py-1.5">
                  <span className="text-slate-300">{w.displayName}</span>
                  <span className="flex items-center gap-1.5">
                    <span>{COLOR_MAP[w.color]?.emoji}</span>
                    <span className="text-green-400 font-bold">+{w.payout}</span>
                    {w.isJackpot && <span className="text-yellow-400 text-xs">JACKPOT</span>}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={() => { setVisible(false); onClose?.(); }}
            className="mt-6 px-6 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm transition-colors"
          >
            Close
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
