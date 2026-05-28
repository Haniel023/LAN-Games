import { useEffect, useState } from 'react';
import { Coins, Shield, ShieldOff, Ban, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../lib/api';
import socket from '../../lib/socket';

export default function UserManager() {
  const [users, setUsers] = useState([]);
  const [grantInputs, setGrantInputs] = useState({});
  const [loading, setLoading] = useState(true);

  async function fetchUsers() {
    try {
      const { data } = await api.get('/users');
      setUsers(data);
    } catch {
      toast.error('Failed to load users');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchUsers();

    function onTokenUpdate() { fetchUsers(); }
    socket.on('leaderboard:updated', onTokenUpdate);
    return () => socket.off('leaderboard:updated', onTokenUpdate);
  }, []);

  async function grantTokens(userId) {
    const amount = parseInt(grantInputs[userId] || 0, 10);
    if (!amount || amount <= 0) return toast.error('Enter a valid amount');

    socket.emit('color_game:grant_tokens', { targetUserId: userId, amount });
    socket.once('grant_success', () => {
      toast.success(`Granted ${amount} tokens!`);
      setGrantInputs(prev => ({ ...prev, [userId]: '' }));
      fetchUsers();
    });
    socket.once('error', ({ message }) => toast.error(message));
  }

  async function toggleAdmin(user) {
    try {
      await api.put(`/users/${user.user_id}`, { is_admin: !user.is_admin });
      toast.success(`${user.display_name} is ${!user.is_admin ? 'now' : 'no longer'} admin`);
      fetchUsers();
    } catch { toast.error('Failed to update user'); }
  }

  async function toggleActive(user) {
    try {
      await api.put(`/users/${user.user_id}`, { is_active: !user.is_active });
      toast.success(`${user.display_name} ${!user.is_active ? 'activated' : 'deactivated'}`);
      fetchUsers();
    } catch { toast.error('Failed to update user'); }
  }

  if (loading) return <div className="text-slate-400 text-sm p-4">Loading users…</div>;

  return (
    <div className="space-y-3">
      {users.map(u => (
        <div
          key={u.user_id}
          className={`bg-perya-bg border rounded-xl p-4 ${u.is_active ? 'border-perya-border' : 'border-red-900/50 opacity-60'}`}
        >
          <div className="flex items-start justify-between flex-wrap gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white">{u.display_name}</span>
                {u.is_admin && (
                  <span className="text-xs bg-yellow-900/60 text-yellow-400 px-2 py-0.5 rounded-full">Admin</span>
                )}
                {!u.is_active && (
                  <span className="text-xs bg-red-900/60 text-red-400 px-2 py-0.5 rounded-full">Banned</span>
                )}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">@{u.username}</div>
              <div className="flex items-center gap-1 mt-1">
                <Coins size={12} className="text-perya-gold" />
                <span className="text-perya-gold font-bold text-sm">{u.tokens.toLocaleString()} tokens</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Grant tokens */}
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  value={grantInputs[u.user_id] || ''}
                  onChange={e => setGrantInputs(prev => ({ ...prev, [u.user_id]: e.target.value }))}
                  placeholder="Amount"
                  min={1}
                  className="w-24 bg-perya-card border border-perya-border rounded-lg px-2 py-1.5 text-white text-sm focus:outline-none focus:border-perya-gold"
                />
                <button
                  onClick={() => grantTokens(u.user_id)}
                  className="flex items-center gap-1 bg-perya-gold hover:bg-perya-gold-dark text-black text-sm font-bold px-3 py-1.5 rounded-lg transition-colors"
                >
                  <Coins size={12} />
                  Give
                </button>
              </div>

              {/* Toggle admin */}
              <button
                onClick={() => toggleAdmin(u)}
                className={`flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                  u.is_admin
                    ? 'border-yellow-700 text-yellow-400 hover:bg-yellow-900/30'
                    : 'border-perya-border text-slate-400 hover:border-yellow-700 hover:text-yellow-400'
                }`}
              >
                {u.is_admin ? <ShieldOff size={12} /> : <Shield size={12} />}
                {u.is_admin ? 'Remove Admin' : 'Make Admin'}
              </button>

              {/* Toggle active */}
              <button
                onClick={() => toggleActive(u)}
                className={`flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                  u.is_active
                    ? 'border-red-900 text-red-400 hover:bg-red-900/20'
                    : 'border-perya-border text-slate-400 hover:border-green-700 hover:text-green-400'
                }`}
              >
                {u.is_active ? <Ban size={12} /> : <UserCheck size={12} />}
                {u.is_active ? 'Ban' : 'Unban'}
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
