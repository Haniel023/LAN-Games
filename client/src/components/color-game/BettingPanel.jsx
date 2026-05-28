import { useState } from 'react';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import socket from '../../lib/socket';
import { COLORS } from '../../lib/constants';

function getColorBetsTotal(activeBets, colorId) {
  return activeBets.filter(b => b.color === colorId).reduce((s, b) => s + b.amount, 0);
}

function getMyBetOnColor(activeBets, colorId, userId) {
  return activeBets.find(b => b.color === colorId && b.userId === userId);
}

export default function BettingPanel({ status, activeBets, userTokens, userId }) {
  const [selectedColor, setSelectedColor] = useState(null);
  const [amount, setAmount] = useState(10);
  const canBet = status === 'countdown';

  function handleColorClick(colorId) {
    setSelectedColor(prev => prev === colorId ? null : colorId);
  }

  function adjustAmount(delta) {
    setAmount(prev => Math.max(1, Math.min(userTokens, prev + delta)));
  }

  function placeBet() {
    if (!selectedColor) return toast.error('Pick a color first!');
    if (amount < 1 || amount > userTokens) return toast.error('Invalid bet amount');

    socket.emit('color_game:place_bet', { color: selectedColor, amount });
    setSelectedColor(null);
    setAmount(10);

    socket.once('error', ({ message }) => toast.error(message));
  }

  return (
    <div className="space-y-4">
      {/* Color grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {COLORS.map(c => {
          const total = getColorBetsTotal(activeBets, c.id);
          const myBet = getMyBetOnColor(activeBets, c.id, userId);
          const isSelected = selectedColor === c.id;
          const alreadyBet = !!myBet;

          return (
            <motion.button
              key={c.id}
              whileTap={{ scale: 0.95 }}
              onClick={() => canBet && !alreadyBet && handleColorClick(c.id)}
              disabled={!canBet || alreadyBet}
              className={`
                relative min-h-[88px] rounded-xl flex flex-col items-center justify-center gap-1.5 transition-all duration-150
                ${alreadyBet ? 'cursor-default' : canBet ? 'cursor-pointer' : 'cursor-not-allowed'}
              `}
              style={{
                background: isSelected
                  ? `linear-gradient(135deg, ${c.hex}cc, ${c.hex}88)`
                  : alreadyBet
                  ? `linear-gradient(135deg, ${c.hex}99, ${c.hex}55)`
                  : canBet
                  ? `linear-gradient(135deg, ${c.hex}66, ${c.hex}33)`
                  : `${c.hex}22`,
                border: `2px solid ${isSelected ? c.hex : c.hex + '88'}`,
                boxShadow: isSelected ? `0 0 16px ${c.hex}88, 0 0 4px ${c.hex}44` : 'none',
                opacity: !canBet && !alreadyBet ? 0.45 : alreadyBet ? 0.75 : 1,
              }}
            >
              <span className="text-3xl leading-none">{c.emoji}</span>
              <span className="font-bold text-sm text-white drop-shadow">{c.label}</span>
              {total > 0 && (
                <span className="text-[10px] text-white/70 font-medium">
                  {total.toLocaleString()} bet
                </span>
              )}
              {alreadyBet && (
                <span className="absolute top-1 right-2 text-xs text-perya-gold font-bold">
                  ✓ {myBet.amount}
                </span>
              )}
            </motion.button>
          );
        })}
      </div>

      {/* Bet controls — only shown when a color is selected */}
      {selectedColor && canBet && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-perya-bg border border-perya-border rounded-xl p-4 space-y-3"
        >
          <p className="text-sm text-slate-400">
            Betting on <span className="font-bold text-white">{COLORS.find(c => c.id === selectedColor)?.label}</span>
          </p>
          <div className="flex items-center gap-3">
            <button
              onClick={() => adjustAmount(-10)}
              className="w-10 h-10 rounded-lg bg-perya-card border border-perya-border text-white font-bold hover:bg-perya-border transition-colors"
            >–10</button>
            <button
              onClick={() => adjustAmount(-1)}
              className="w-10 h-10 rounded-lg bg-perya-card border border-perya-border text-white font-bold hover:bg-perya-border transition-colors"
            >–1</button>
            <input
              type="number"
              value={amount}
              onChange={e => setAmount(Math.max(1, Math.min(userTokens, parseInt(e.target.value) || 1)))}
              className="flex-1 bg-perya-card border border-perya-border rounded-lg px-3 py-2 text-white text-center font-bold focus:outline-none focus:border-perya-gold"
              min={1}
              max={userTokens}
            />
            <button
              onClick={() => adjustAmount(1)}
              className="w-10 h-10 rounded-lg bg-perya-card border border-perya-border text-white font-bold hover:bg-perya-border transition-colors"
            >+1</button>
            <button
              onClick={() => adjustAmount(10)}
              className="w-10 h-10 rounded-lg bg-perya-card border border-perya-border text-white font-bold hover:bg-perya-border transition-colors"
            >+10</button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setAmount(Math.floor(userTokens / 2))}
              className="flex-1 py-2 rounded-lg bg-perya-card border border-perya-border text-slate-300 text-sm hover:border-perya-gold transition-colors"
            >
              Half
            </button>
            <button
              onClick={() => setAmount(userTokens)}
              className="flex-1 py-2 rounded-lg bg-perya-card border border-perya-border text-slate-300 text-sm hover:border-perya-gold transition-colors"
            >
              All In
            </button>
            <button
              onClick={placeBet}
              className="flex-[2] py-2 rounded-lg bg-perya-gold hover:bg-perya-gold-dark text-black font-bold text-sm transition-colors"
            >
              Place Bet ({amount} tokens)
            </button>
          </div>
        </motion.div>
      )}

      {!canBet && status === 'waiting' && (
        <div className="text-center py-5">
          <div className="text-3xl mb-2">⏳</div>
          <p className="text-slate-400 text-sm font-medium">Waiting for admin to start a round…</p>
        </div>
      )}
      {!canBet && status === 'rolling' && (
        <div className="text-center py-5">
          <div className="text-3xl mb-2 animate-bounce">🎲</div>
          <p className="text-yellow-300 font-bold text-sm tracking-wide animate-pulse">Rolling the dice…</p>
        </div>
      )}
      {!canBet && status === 'finished' && (
        <div className="text-center py-5">
          <div className="text-3xl mb-2">🏁</div>
          <p className="text-slate-400 text-sm">Round finished. Next round starting soon…</p>
        </div>
      )}
    </div>
  );
}
