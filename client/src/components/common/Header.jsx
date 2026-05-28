import { Link, useNavigate } from 'react-router-dom';
import { Coins, LayoutDashboard, LogOut } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRef, useEffect, useState } from 'react';

export default function Header({ user, onLogout }) {
  const navigate = useNavigate();
  const prevTokens = useRef(user?.tokens);
  const [flash, setFlash] = useState(null); // 'up' | 'down'

  useEffect(() => {
    if (user?.tokens !== prevTokens.current && prevTokens.current !== undefined) {
      setFlash(user.tokens > prevTokens.current ? 'up' : 'down');
      const t = setTimeout(() => setFlash(null), 800);
      prevTokens.current = user.tokens;
      return () => clearTimeout(t);
    }
    prevTokens.current = user?.tokens;
  }, [user?.tokens]);

  function handleLogout() {
    onLogout();
    navigate('/login');
  }

  return (
    <header className="bg-perya-card border-b border-perya-border sticky top-0 z-40">
      <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
        <Link to="/game" className="flex items-center gap-2 text-perya-gold font-bold text-lg">
          🎲 LAN Games
        </Link>

        {user && (
          <div className="flex items-center gap-3">
            {/* Token balance */}
            <motion.div
              key={user.tokens}
              animate={flash === 'up' ? { scale: [1, 1.2, 1], color: ['#f5c542', '#22c55e', '#f5c542'] }
                       : flash === 'down' ? { scale: [1, 0.9, 1], color: ['#f5c542', '#ef4444', '#f5c542'] }
                       : {}}
              transition={{ duration: 0.5 }}
              className="flex items-center gap-1.5 bg-perya-bg border border-perya-border rounded-full px-3 py-1"
            >
              <Coins size={14} className="text-perya-gold" />
              <span className="text-perya-gold font-bold text-sm">{user.tokens.toLocaleString()}</span>
            </motion.div>

            <span className="text-slate-300 text-sm hidden sm:block">{user.display_name}</span>

            {!!user.is_admin && (
              <Link
                to="/admin"
                className="p-1.5 rounded-lg hover:bg-perya-border transition-colors text-slate-400 hover:text-white"
                title="Admin Panel"
              >
                <LayoutDashboard size={18} />
              </Link>
            )}

            <button
              onClick={handleLogout}
              className="p-1.5 rounded-lg hover:bg-perya-border transition-colors text-slate-400 hover:text-red-400"
              title="Sign out"
            >
              <LogOut size={18} />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
